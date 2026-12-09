/* 由 src/host.ts 生成 — 请勿直接编辑；改动请写在 src/ 里并运行 pnpm build。 */
/**
 * 名词放大镜 — Host 半边。
 *
 * 职责：
 * 1. 两条 Web 路由（`POST /term-lens/explain`、`GET /term-lens/config`）给
 *    Web UI 挂件用，必须先过 harness 的 connection 信任栅栏；
 * 2. 两个模型工具（`explain_term` / `explain_plain`），让 Agent 在对话里也能
 *    解释名词、把话讲成人话。
 *
 * 所有注册都通过 `ctx.effect(...)` / `ctx.inject(...)` 完成，卸载时由
 * Cordis 自动清理，反复挂载/卸载不会重复注册。
 */
import {
  CARD_KINDS,
  CONFIG_PATH,
  EXPLAIN_PATH,
  LANG_DIRECTIONS,
  MAX_BODY_BYTES,
  MAX_SENTENCE_CHARS,
  normalizeConfig,
                      
} from './config.js'
import { Config } from './schema.js'
import { createExplainEngine, normalizeSentence, normalizeTerm, publicErrorMessage,                                         } from './engine.js'
import { decideFence,                     } from './guard.js'

/** Cordis 函数插件名。 */
export const name = 'term-lens'

/**
 * 硬依赖只有工具注册表与模型服务：两个工具在没有 Web 的 composition 里依然可用。
 *
 * Web 路由放在 `ctx.inject(['webServer', 'connection'], ...)` 的子 fiber 里：
 * **信任栅栏是硬依赖**，没有 connection 就不注册路由 —— 这是「构造上 fail closed」，
 * 比在 handler 里判断更可靠（计费模型调用与出站抓取不该存在无鉴权的入口）。
 *
 * `web`（联网检索）与 `agentDefaultModel`（默认模型）用 `ctx.get()` 机会式读取并
 * 在缺失时降级 —— 不对 free-search 之类的 bundle 做硬依赖。
 */
export const inject = ['tools', 'llm']

export { Config }

/** `ctx.webServer.register` 需要的最小路由形状。 */
                        
                          
              
                                                                   
 

/** `node:http` 请求的最小投影。 */
                           
                 
              
                                                        
                                                             
                 
 

/** `node:http` 响应的最小投影。 */
                            
                    
                                              
                                        
 

/** 插件上下文的最小投影（真实类型是 Cordis Context）。 */
                       
                            
                                                             
                                                                               
 

/** JSON 响应（no-store：解释结果是实时事实）。 */
function sendJson(res                  , status        , payload         )       {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(payload))
}

/** 405 + Allow 头。 */
function sendMethodNotAllowed(res                  , allow        )       {
  res.statusCode = 405
  res.setHeader('allow', allow)
  res.end()
}

/** 内部错误只写 Host 日志：原始 message 可能含主机名、URL、状态码或配置提示。 */
function logInternal(scope        , error         )       {
  if (typeof console === 'undefined' || typeof console.error !== 'function') return
  console.error(`[term-lens] ${scope}:`, error)
}

/** 读取有上限的请求体；超限返回 `null`。 */
async function readBoundedBody(req                 )                         {
  const chunks               = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.byteLength
    if (size > MAX_BODY_BYTES) {
      req.resume?.()
      return null
    }
    chunks.push(chunk)
  }
  return Buffer.concat(chunks, size).toString('utf8')
}

/** explain 请求体的两种形态：名词，或一句话。 */
                  
                                                                                                  
                                                                 

/**
 * 解析 explain 请求体（wire 层校验）。
 *
 * 兼容旧调用：只给 `term` 时按名词模式处理；给了 `text` 或 `mode: 'sentence'`
 * 时按一句话模式处理。
 */
function parseExplainBody(text        )                     {
  let body         
  try {
    body = JSON.parse(text)
  } catch {
    return null
  }
  if (typeof body !== 'object' || body === null) return null
  const value = body                           
  const mode = typeof value.mode === 'string' && (CARD_KINDS                     ).includes(value.mode) ? value.mode : undefined
  const wantsSentence = mode === 'sentence' || (mode === undefined && typeof value.text === 'string' && value.text !== '')
  if (wantsSentence) {
    if (typeof value.text !== 'string') return null
    const outputLang = value.output_lang === 'en' ? 'en' : value.output_lang === 'zh' ? 'zh' : undefined
    return { mode: 'sentence', text: value.text, ...(outputLang ? { output_lang: outputLang } : {}) }
  }
  if (typeof value.term !== 'string') return null
  const lang =
    typeof value.lang === 'string' && (LANG_DIRECTIONS                     ).includes(value.lang)
      ? (value.lang                     )
      : undefined
  const withWeb = typeof value.with_web === 'boolean' ? value.with_web : undefined
  const context = typeof value.context === 'string' && value.context.trim() !== '' ? value.context.slice(0, 800) : undefined
  return {
    mode: 'term',
    term: value.term,
    ...(lang ? { lang } : {}),
    ...(withWeb === undefined ? {} : { with_web: withWeb }),
    ...(context ? { context } : {}),
  }
}

/** 工具的模型可见参数 schema。 */
const TOOL_PARAMETERS = {
  type: 'object',
  additionalProperties: false,
  required: ['term'],
  properties: {
    term: {
      type: 'string',
      description: '要解释的名词或术语，1–80 字符。短语也可以，例如 "CAP 定理"、"HTTP keep-alive"。',
    },
    lang: {
      type: 'string',
      enum: ['zh-en', 'en-zh'],
      description: '翻译方向：zh-en 给出英文译名，en-zh 给出中文译名。省略时用用户配置的默认方向。',
    },
    with_web: {
      type: 'boolean',
      description:
        '是否联网核验。新术语、小众名词或明显有时效性的名词设 true；纯常识术语设 false 可省掉一次检索。省略时按用户配置的联网策略决定。',
    },
    context: {
      type: 'string',
      description: '这个词出现的那句话或那段话。同一个词在不同领域含义不同，带上上下文才能解释对话里真正想说的那一义。',
    },
  },
}         

/** 工具结果 schema（模型看到的返回结构）。 */
const TOOL_OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['term', 'definition', 'usage', 'related_terms', 'example', 'translation', 'confidence', 'verified', 'sources', 'note'],
  properties: {
    term: { type: 'string' },
    definition: { type: 'string', description: '2-3 句通俗定义。' },
    usage: { type: 'string', description: '典型用途 / 应用场景。' },
    related_terms: { type: 'array', items: { type: 'string' }, description: '最多 3 个相关概念。' },
    example: { type: 'string', description: '一个简短例子。' },
    translation: { type: 'string', description: '按 lang 方向给出的译名。' },
    confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
    verified: { type: 'boolean', description: '是否真的联网核验过。' },
    sources: {
      type: 'array',
      description: '最多 3 条来源，标注域名。',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['url', 'domain'],
        properties: { url: { type: 'string' }, domain: { type: 'string' }, title: { type: 'string' } },
      },
    },
    note: { type: 'string', description: '一句面向用户的说明，例如「未联网核验」。' },
    plain_text: { type: 'string', description: '结构化解析失败时的原始模型输出。' },
  },
}         

/** 一句话大白话工具的模型可见参数。 */
const PLAIN_PARAMETERS = {
  type: 'object',
  additionalProperties: false,
  required: ['text'],
  properties: {
    text: {
      type: 'string',
      description: `读不懂的那段话，照抄原文（1–${MAX_SENTENCE_CHARS} 字符）。一般是你上一条回答里最绕的一两句、报错原文、或文档片段；不要自己改写后再传。`,
    },
    output_lang: {
      type: 'string',
      enum: ['zh', 'en'],
      description: '大白话用哪种语言讲，默认 zh。用户用英文提问时传 en。',
    },
  },
}         

/** 一句话大白话工具的结果 schema。 */
const PLAIN_OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['text', 'gist', 'plain', 'jargon', 'example', 'confidence'],
  properties: {
    text: { type: 'string', description: '原文（超长时已截断）。' },
    gist: { type: 'string', description: '一句话说清这段话在讲什么。' },
    plain: { type: 'string', description: '整段话的大白话复述。' },
    jargon: {
      type: 'array',
      description: '最多 4 个造成理解障碍的术语及其人话含义。',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['term', 'plain'],
        properties: { term: { type: 'string' }, plain: { type: 'string' } },
      },
    },
    example: { type: 'string', description: '一个生活化类比或小例子。' },
    confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
    plain_text: { type: 'string', description: '结构化解析失败时的原始模型输出。' },
  },
}         

/** 把一句话结果压成一段人类可读的文本（工具卡片正文）。 */
export function renderSentenceResult(result                )         {
  if (result.plain_text !== null) return result.plain_text
  const lines           = []
  if (result.gist !== '') lines.push(`一句话：${result.gist}`)
  if (result.plain !== '') lines.push(`大白话：${result.plain}`)
  if (result.jargon.length > 0) {
    lines.push(`术语：${result.jargon.map((item) => `${item.term}（${item.plain}）`).join('；')}`)
  }
  if (result.example !== '') lines.push(`打个比方：${result.example}`)
  lines.push(`置信度：${result.confidence}`)
  return lines.join('\n')
}

/** 把结果压成一段人类可读的文本（工具卡片正文）。 */
export function renderResult(result               )         {
  const translation = typeof result.translation === 'string' ? result.translation.trim() : ''
  const distinct = translation !== '' && translation.toLowerCase() !== result.term.trim().toLowerCase() ? translation : ''
  const head = distinct === '' ? `【${result.term}】` : `【${result.term}】→ ${distinct}`
  const lines           = [head]
  if (result.plain_text !== null) {
    lines.push(result.plain_text)
  } else {
    lines.push(`定义：${result.definition}`)
    if (result.usage !== '') lines.push(`用途：${result.usage}`)
    if (result.related_terms.length > 0) lines.push(`相关概念：${result.related_terms.join('、')}`)
    if (result.example !== '') lines.push(`例子：${result.example}`)
  }
  lines.push(`置信度：${result.confidence}｜${result.web.note}`)
  if (result.web.sources.length > 0) {
    lines.push(`来源：${result.web.sources.map((source) => source.domain).join('、')}`)
  }
  return lines.join('\n')
}

/** 插件入口。 */
export function apply(ctx             , rawConfig         )       {
  const config                 = normalizeConfig(rawConfig)
  const engine = createExplainEngine(ctx, config)

  // ── 模型工具：与 UI 挂件共用同一套两层解释逻辑 ──────────────────────────
  ctx.effect(
    () =>
      (
        ctx.get('tools')     
                                                                   
         
      ).register({
        name: 'explain_term',
        description:
          '解释一个名词或术语：给出通俗定义、典型用途、最多三个相关概念、一个简短例子和中英互译，需要时联网核验并返回来源域名。用于用户问「什么是 X」「X 是什么意思」，或阅读中遇到不认识的术语时。',
        parameters: TOOL_PARAMETERS,
        output: {
          schema: TOOL_OUTPUT_SCHEMA,
          render: (_args         , value                         ) => [
            { type: 'text', text: renderResult(value                            ) },
          ],
        },
        async execute(args                         , exec                          ) {
          const result = await engine.explain({
            term: normalizeTerm(args.term),
            ...(args.lang === 'zh-en' || args.lang === 'en-zh' ? { lang: args.lang } : {}),
            ...(typeof args.with_web === 'boolean' ? { withWeb: args.with_web } : {}),
            ...(typeof args.context === 'string' ? { context: args.context } : {}),
            ...(exec.signal ? { signal: exec.signal } : {}),
          })
          return {
            term: result.term,
            definition: result.definition,
            usage: result.usage,
            related_terms: result.related_terms,
            example: result.example,
            translation: result.translation,
            confidence: result.confidence,
            verified: result.web.verified,
            sources: result.web.sources,
            note: result.web.note,
            ...(result.plain_text === null ? {} : { plain_text: result.plain_text }),
          }
        },
      }),
    'term-lens: tool explain_term',
  )

  // ── 模型工具：把一段看不懂的话讲成大白话 ────────────────────────────────
  ctx.effect(
    () =>
      (
        ctx.get('tools')     
                                                                   
         
      ).register({
        name: 'explain_plain',
        description:
          '把一段话换成大白话讲清楚：先给一句话结论（这段话在说什么事），再整段复述成人话，挑出最多 4 个卡人的术语逐个解释，最后打个比方。用于用户说「看不懂」「说人话」「这是什么意思」，或你自己上一条回答太专业、需要落地解释时；也可以直接传报错信息或文档片段。',
        parameters: PLAIN_PARAMETERS,
        output: {
          schema: PLAIN_OUTPUT_SCHEMA,
          render: (_args         , value                         ) => [
            { type: 'text', text: renderSentenceResult(value                             ) },
          ],
        },
        async execute(args                         , exec                          ) {
          const result = await engine.explainSentence({
            text: normalizeSentence(args.text).text,
            ...(args.output_lang === 'en' ? { outputLang: 'en'          } : {}),
            ...(exec.signal ? { signal: exec.signal } : {}),
          })
          return {
            text: result.text,
            gist: result.gist,
            plain: result.plain,
            jargon: result.jargon,
            example: result.example,
            confidence: result.confidence,
            ...(result.plain_text === null ? {} : { plain_text: result.plain_text }),
          }
        },
      }),
    'term-lens: tool explain_plain',
  )

  // ── Web 半边的两条路由 ────────────────────────────────────────────────
  // `connection` 是硬依赖：没有信任栅栏就不注册路由（fail closed by construction）。
  ctx.inject(['webServer', 'connection'], (webCtx) => {
    const webServer = webCtx.get('webServer')                                                 

    /**
     * connection 信任栅栏：Host/Origin 校验（防 DNS rebinding / 跨站调用）+ 浏览器令牌认证。
     * 判定本身抽在 `guard.ts`（纯函数、可单测）：服务缺失一律 503，绝不静默放行。
     */
    const rejected = (req                 , res                  )          => {
      const connection = webCtx.get('connection')                              
      const decision = decideFence(connection, req)
      if (!decision.reject) return false
      res.statusCode = decision.status ?? 403
      res.end()
      return true
    }

    webCtx.effect(
      () =>
        webServer.register({
          kind: 'exact',
          path: CONFIG_PATH,
          handler: async (req, res) => {
            if (rejected(req, res)) return
            if (req.method !== 'GET' && req.method !== 'HEAD') {
              sendMethodNotAllowed(res, 'GET, HEAD')
              return
            }
            // 面板要把「用哪个模型、计入余额」显示出来，所以这里顺手解析一次路由。
            const model = await engine.model().catch(() => ({ provider: '', model: '' }))
            sendJson(res, 200, {
              config,
              runtime: { webAvailable: engine.webAvailable(), model },
            })
          },
        }),
      `term-lens: GET ${CONFIG_PATH}`,
    )

    webCtx.effect(
      () =>
        webServer.register({
          kind: 'exact',
          path: EXPLAIN_PATH,
          handler: async (req, res) => {
            if (rejected(req, res)) return
            if (req.method !== 'POST') {
              sendMethodNotAllowed(res, 'POST')
              return
            }
            const contentType = String(req.headers['content-type'] ?? '')
              .split(';', 1)[0]
              ?.trim()
              .toLowerCase()
            if (contentType !== 'application/json') {
              sendJson(res, 415, { ok: false, error: 'content-type 必须是 application/json' })
              return
            }
            let text               
            try {
              text = await readBoundedBody(req)
            } catch (error) {
              // 细节只进 Host 日志；回给浏览器的只有固定文案。
              logInternal('explain: request body unreadable', error)
              sendJson(res, 400, { ok: false, error: '请求体读取失败' })
              return
            }
            if (text === null) {
              sendJson(res, 413, { ok: false, error: '请求体过大' })
              return
            }
            const body = parseExplainBody(text)
            if (body === null) {
              sendJson(res, 400, { ok: false, error: '请求体必须是 JSON：名词用 {term}，一句话用 {mode:"sentence", text}' })
              return
            }
            try {
              if (body.mode === 'sentence') {
                const result = await engine.explainSentence({
                  text: body.text,
                  ...(body.output_lang ? { outputLang: body.output_lang } : {}),
                })
                sendJson(res, 200, { ok: true, result })
                return
              }
              const result = await engine.explain({
                term: body.term,
                ...(body.lang ? { lang: body.lang } : {}),
                ...(body.with_web === undefined ? {} : { withWeb: body.with_web }),
                ...(body.context ? { context: body.context } : {}),
              })
              sendJson(res, 200, { ok: true, result })
            } catch (error) {
              // 输入校验类错误可以原样回给用户；上游 provider / 检索的原始 message 不外发。
              logInternal('explain failed', error)
              sendJson(res, 502, {
                ok: false,
                code: 'EXPLAIN_FAILED',
                error: publicErrorMessage(error, '解释失败，请稍后重试'),

              })
            }
          },
        }),
      `term-lens: POST ${EXPLAIN_PATH}`,
    )
  })
}


//# sourceURL=src/host.ts