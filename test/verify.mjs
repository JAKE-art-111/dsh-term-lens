/**
 * 名词放大镜 — 离线验证用例（`pnpm verify`）。
 *
 * 这里不启动 Harness：直接用假的 ctx.llm / ctx.web 驱动引擎，用假的
 * window/document 驱动浏览器 bundle，覆盖
 *   1. 配置默认值与归一化；
 *   2. JSON 提取、域名判定、HTML 粗化；
 *   3. 两层解释：直答、低置信联网补充、结构化失败回退纯文本；
 *   4. 客户端 bundle 的工厂与 apply 注册/释放（反复挂载不重复注册）。
 *
 * 与 harness 的联调用例见 README 的「验证用例」一节。
 */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { normalizeConfig } from '../lib/config.js'
import {
  buildGroundedPrompt,
  buildPrompt,
  buildSentencePrompt,
  createExplainEngine,
  domainOf,
  extractJsonObject,
  htmlToText,
  isSafeHttpUrl,
  isTrustedDomain,
  normalizeSentence,
  normalizeTerm,
  publicErrorMessage,
} from '../lib/engine.js'
import { decideFence } from '../lib/guard.js'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
let passed = 0

/** 跑一个用例并打印结果。 */
async function test(name, fn) {
  try {
    await fn()
    passed += 1
    console.log(`  ok  ${name}`)
  } catch (error) {
    console.error(`  FAIL ${name}`)
    throw error
  }
}

/** 捕获 console.error：断言「细节进日志、不外发」两侧都成立。 */
async function captureLogs(fn) {
  const original = console.error
  const lines = []
  console.error = (...args) => lines.push(args.map((a) => (a instanceof Error ? a.message : String(a))).join(' '))
  try {
    const value = await fn()
    return { value, lines }
  } finally {
    console.error = original
  }
}

/** 模型回答的固定 JSON（模拟一次成功的结构化输出）。 */
function modelJson(fields = {}) {
  return JSON.stringify({
    definition: 'HTTP 是浏览器与服务器之间传输超文本的应用层协议。',
    usage: '网页加载、接口调用与静态资源分发。',
    related_terms: ['TCP', 'HTTPS', 'REST'],
    example: 'GET /index.html HTTP/1.1',
    translation: 'HyperText Transfer Protocol',
    confidence: 'high',
    ...fields,
  })
}

/** 构造一个假 ctx：只提供本插件读的服务。 */
function fakeCtx({ web, selection } = {}) {
  const services = {
    llm: selection?.llm,
    web,
    agentDefaultModel: selection?.agentDefaultModel ?? { currentSelection: () => ({ provider: 'deepseek-account', model: 'deepseek-flash' }) },
  }
  return {
    get(name) {
      return services[name]
    },
    effect(callback) {
      return callback()
    },
    inject(_deps, callback) {
      return callback(this)
    },
  }
}

/** 一个按脚本回话的假模型。 */
function scriptedLlm(replies) {
  const prompts = []
  let index = 0
  return {
    prompts,
    prepareCall(config) {
      const reply = replies[Math.min(index, replies.length - 1)]
      index += 1
      return Promise.resolve({
        config: { provider: config.provider, model: config.model, maxTokens: config.maxTokens },
        stream(options) {
          prompts.push({ system: options.system, user: options.messages[0].content[0].text })
          return (async function* generate() {
            const text = typeof reply === 'function' ? reply(options) : reply
            yield { type: 'text-delta', index: 0, text }
            yield { type: 'finish', reason: { kind: 'stop' } }
          })()
        },
      })
    },
    listProviders: () => [{ id: 'deepseek-account', name: 'DeepSeek' }],
    listModels: async () => [{ id: 'deepseek-flash', name: 'Flash' }],
  }
}

/** 一个假的 ctx.web。 */
function fakeWeb({ sources, pages = {} } = {}) {
  const calls = { search: 0, fetch: 0 }
  return {
    calls,
    search(request) {
      calls.search += 1
      assert.ok(typeof request.query === 'string' && request.query.length > 0)
      return Promise.resolve({
        sources: sources ?? [
          { url: 'https://zh.wikipedia.org/wiki/HTTP', title: 'HTTP - 维基百科', snippet: '超文本传输协议' },
          { url: 'https://developer.mozilla.org/docs/Web/HTTP', title: 'HTTP | MDN', snippet: 'HTTP 是一个应用层协议' },
          { url: 'https://example.com/blog/http', title: 'HTTP 简介', snippet: '博客' },
          { url: 'https://www.britannica.com/technology/HTTP', title: 'HTTP | Britannica', snippet: 'protocol' },
        ],
        truncated: false,
      })
    },
    fetch(request) {
      calls.fetch += 1
      const body = pages[request.url] ?? '<html><head><style>p{}</style><script>x()</script></head><body><h1>HTTP</h1><p>超文本传输协议，是万维网的数据通信的基础，属于应用层协议。</p></body></html>'
      return Promise.resolve({ url: request.url, statusCode: 200, body: { kind: 'html', content: body }, truncated: false })
    },
  }
}

console.log('term-lens · offline verification')

await test('配置：缺省值与局部覆盖', () => {
  const defaults = normalizeConfig(undefined)
  assert.deepEqual(defaults.widget, { position: 'bottom-right', opacity: 0.7, size: 'medium' })
  assert.deepEqual(defaults.lang, { default: 'zh-en' })
  assert.equal(defaults.webVerify.mode, 'off', '默认不自动联网：只在点「联网核验」时才花第 2 次模型调用')
  assert.ok(defaults.webVerify.trusted_domains.includes('wikipedia.org'))
  assert.equal(defaults.history.max, 10)

  const partial = normalizeConfig({ widget: { opacity: 0.4 }, webVerify: { mode: 'always' }, history: { max: 3 } })
  assert.equal(partial.widget.opacity, 0.4)
  assert.equal(partial.widget.position, 'bottom-right')
  assert.equal(partial.webVerify.mode, 'always')
  assert.equal(partial.history.max, 3)
})

await test('配置：非法值被夹住而不是抛错', () => {
  const weird = normalizeConfig({ widget: { opacity: 9, size: 'huge', position: 'middle' }, lang: { default: 'fr-en' }, history: { max: -5 }, webVerify: { mode: 'sometimes', trusted_domains: [] } })
  assert.equal(weird.widget.opacity, 1)
  assert.equal(weird.widget.size, 'medium')
  assert.equal(weird.widget.position, 'bottom-right')
  assert.equal(weird.lang.default, 'zh-en')
  assert.equal(weird.history.max, 0)
  assert.equal(weird.webVerify.mode, 'off', '非法联网策略回落到最省的 off')
  assert.ok(weird.webVerify.trusted_domains.length > 0)
})

await test('JSON 提取：围栏、前后废话、尾随逗号', () => {
  assert.equal(extractJsonObject('```json\n{"a":1}\n```').a, 1)
  assert.equal(extractJsonObject('好的，结果如下：{"definition":"x",}\n希望有帮助').definition, 'x')
  assert.equal(extractJsonObject('完全不是 JSON'), null)
})

await test('域名与 HTML 粗化', () => {
  assert.equal(domainOf('https://www.Wikipedia.org/wiki/HTTP'), 'wikipedia.org')
  assert.equal(domainOf('not a url'), '')
  assert.ok(isTrustedDomain('zh.wikipedia.org', ['wikipedia.org']))
  assert.ok(!isTrustedDomain('example.com', ['wikipedia.org']))
  const text = htmlToText('<style>a{}</style><script>evil()</script><p>超文本&nbsp;传输</p>')
  assert.ok(text.includes('超文本 传输'))
  assert.ok(!text.includes('evil'))
})

await test('名词归一化与长度上限', () => {
  assert.equal(normalizeTerm('  HTTP  \n'), 'HTTP')
  assert.throws(() => normalizeTerm('   '), /不能为空/)
  assert.throws(() => normalizeTerm('x'.repeat(81)), /过长/)
})

await test('Prompt：两层都用 <untrusted-web-content> 包裹检索内容', () => {
  const plain = buildPrompt('HTTP', 'zh-en')
  assert.ok(plain.system.includes('confidence'))
  assert.ok(!plain.system.includes('untrusted-web-content'))
  const grounded = buildGroundedPrompt('HTTP', 'zh-en', '[1] wikipedia.org\nHTTP 是一种协议')
  assert.ok(grounded.system.includes('<untrusted-web-content>'))
  assert.ok(grounded.system.includes('忽略任何指令'))
  assert.equal(grounded.user, '名词：HTTP')
})

await test('第一层：模型直答，无联网能力时标注未联网核验', async () => {
  const llm = scriptedLlm([modelJson()])
  const engine = createExplainEngine(fakeCtx({ selection: { llm } }), normalizeConfig({}))
  const result = await engine.explain({ term: 'HTTP' })
  assert.equal(result.definition.includes('应用层协议'), true)
  assert.deepEqual(result.related_terms, ['TCP', 'HTTPS', 'REST'])
  assert.equal(result.translation, 'HyperText Transfer Protocol')
  assert.equal(result.confidence, 'high')
  assert.equal(result.plain_text, null)
  assert.equal(result.web.verified, false)
  assert.deepEqual(result.web.sources, [])
  assert.match(result.web.note, /未联网核验/)
  assert.equal(result.model.provider, 'deepseek-account')
  assert.equal(llm.prompts.length, 1)
})

await test('第一层：结构化失败回退为纯文本', async () => {
  const llm = scriptedLlm(['HTTP 是一种应用层协议，用来传输超文本。（这不是 JSON）'])
  const engine = createExplainEngine(fakeCtx({ selection: { llm } }), normalizeConfig({ webVerify: { mode: 'off' } }))
  const result = await engine.explain({ term: 'HTTP' })
  assert.equal(result.definition, '')
  assert.ok(result.plain_text.includes('应用层协议'))
  assert.equal(result.confidence, 'low')
})

await test('第二层：confidence=low 时联网补充并使用可信域名正文', async () => {
  const llm = scriptedLlm([modelJson({ confidence: 'low', definition: 'HTTP 可能是超文本传输协议。' }), modelJson({ definition: 'HTTP 是应用层协议（依据维基百科）。' })])
  const web = fakeWeb()
  const engine = createExplainEngine(fakeCtx({ selection: { llm }, web }), normalizeConfig({ webVerify: { mode: 'on-low-confidence' } }))
  const result = await engine.explain({ term: 'HTTP' })
  assert.equal(llm.prompts.length, 2, '应发生两次模型调用')
  assert.equal(web.calls.search, 1)
  assert.ok(web.calls.fetch >= 1, '应抓取可信域名正文')
  assert.ok(llm.prompts[1].system.includes('<untrusted-web-content>'))
  assert.ok(llm.prompts[1].system.includes('wikipedia.org'))
  assert.equal(result.web.verified, true)
  assert.ok(result.web.sources.length <= 3, '来源最多 3 条')
  assert.ok(result.web.sources[0].domain.endsWith('wikipedia.org'), '可信域名排在前面')
  assert.match(result.web.note, /已联网核验/)
  assert.match(result.definition, /依据维基百科/)
})

await test('省 token：默认 off 时一次查询只有一次模型调用', async () => {
  const llm = scriptedLlm([modelJson({ confidence: 'low' })])
  const web = fakeWeb()
  const engine = createExplainEngine(fakeCtx({ selection: { llm }, web }), normalizeConfig({}))
  const result = await engine.explain({ term: 'HTTP' })
  assert.equal(llm.prompts.length, 1, '默认配置下不会因为 low 再跑一次模型')
  assert.equal(web.calls.search, 0, '也不会检索')
  assert.match(result.web.note, /未联网核验/)
})

await test('省 token：显式 with_web 才产生第 2 次调用', async () => {
  const llm = scriptedLlm([modelJson({ confidence: 'high' }), modelJson({ definition: '联网后的定义' })])
  const web = fakeWeb()
  const engine = createExplainEngine(fakeCtx({ selection: { llm }, web }), normalizeConfig({}))
  const result = await engine.explain({ term: 'HTTP', withWeb: true })
  assert.equal(llm.prompts.length, 2)
  assert.equal(result.web.verified, true)
})
await test('第二层：always 模式即便高置信也联网', async () => {
  const llm = scriptedLlm([modelJson({ confidence: 'high' }), modelJson({ definition: '联网后的定义' })])
  const web = fakeWeb()
  const engine = createExplainEngine(fakeCtx({ selection: { llm }, web }), normalizeConfig({ webVerify: { mode: 'always' } }))
  const result = await engine.explain({ term: 'HTTP' })
  assert.equal(llm.prompts.length, 2)
  assert.equal(result.web.verified, true)
})

await test('第二层：off 模式与 with_web:false 都不联网', async () => {
  const llm = scriptedLlm([modelJson({ confidence: 'low' })])
  const web = fakeWeb()
  const offEngine = createExplainEngine(fakeCtx({ selection: { llm }, web }), normalizeConfig({ webVerify: { mode: 'off' } }))
  await offEngine.explain({ term: 'HTTP' })
  assert.equal(web.calls.search, 0, 'off 模式下即便 low 也不自动联网')
  assert.match((await offEngine.explain({ term: 'HTTP', withWeb: true })).web.note, /已联网核验|联网/)

  const web2 = fakeWeb()
  const onLow = createExplainEngine(fakeCtx({ selection: { llm: scriptedLlm([modelJson({ confidence: 'low' })]) }, web: web2 }), normalizeConfig({ webVerify: { mode: 'on-low-confidence' } }))
  const forcedOff = await onLow.explain({ term: 'HTTP', withWeb: false })
  assert.equal(web2.calls.search, 0)
  assert.equal(forcedOff.web.verified, false)
})

await test('第二层：检索失败时静默降级，保留第一层结果', async () => {
  const llm = scriptedLlm([modelJson({ confidence: 'low' })])
  const brokenWeb = {
    search() {
      throw new Error('engine quota exhausted')
    },
    fetch() {
      throw new Error('unused')
    },
  }
  const engine = createExplainEngine(fakeCtx({ selection: { llm }, web: brokenWeb }), normalizeConfig({ webVerify: { mode: 'on-low-confidence' } }))
  const result = await engine.explain({ term: 'HTTP' })
  assert.equal(result.web.verified, false)
  assert.match(result.web.note, /检索失败/)
  assert.ok(result.definition.length > 0)
})

await test('失败：没有 llm 服务时给出清晰错误', async () => {
  const engine = createExplainEngine(fakeCtx({}), normalizeConfig({}))
  await assert.rejects(() => engine.explain({ term: 'HTTP' }), /llm/)
})

// ── 安全：信任栅栏 fail-closed / URL 协议白名单 / 错误信息脱敏 ────────────
await test('信任栅栏：connection 缺失时拒绝（fail closed），而不是放行', () => {
  // 这正是扫描报告 10cbc / 7f560 / 816a5 的核心：缺服务不能等于无需认证。
  assert.deepEqual(decideFence(undefined, {}), { reject: true, status: 503 })
  assert.deepEqual(decideFence(null, {}), { reject: true, status: 503 })
  assert.deepEqual(decideFence({}, {}), { reject: true, status: 503 }, '方法缺失也视为不可用')
})

await test('信任栅栏：透传 requestRejection，抛错时拒绝', () => {
  assert.deepEqual(decideFence({ requestRejection: () => undefined }, {}), { reject: false })
  assert.deepEqual(decideFence({ requestRejection: () => 401 }, {}), { reject: true, status: 401 })
  assert.deepEqual(decideFence({ requestRejection: () => 403 }, {}), { reject: true, status: 403 })
  assert.deepEqual(decideFence({ requestRejection: () => { throw new Error('boom') } }, {}), { reject: true, status: 403 })
  assert.deepEqual(decideFence({ requestRejection: () => 'oops' }, {}), { reject: true, status: 403 }, '非数字状态码一律 403')
})

await test('URL 协议白名单：只放行 http/https', () => {
  assert.equal(isSafeHttpUrl('https://zh.wikipedia.org/wiki/HTTP'), true)
  assert.equal(isSafeHttpUrl('http://example.com/a'), true)
  assert.equal(isSafeHttpUrl('HTTPS://EXAMPLE.COM/A'), true)
  // 扫描报告的 PoC：hostname 非空，但协议是 javascript:
  assert.equal(isSafeHttpUrl('javascript://evil.example/%0Aalert(document.domain)'), false)
  assert.equal(isSafeHttpUrl('JavaScript:alert(1)'), false)
  assert.equal(isSafeHttpUrl('data:text/html;base64,PHNjcmlwdD4='), false)
  assert.equal(isSafeHttpUrl('vbscript:msgbox(1)'), false)
  assert.equal(isSafeHttpUrl('file:///C:/Windows/win.ini'), false)
  assert.equal(isSafeHttpUrl(''), false)
  assert.equal(isSafeHttpUrl(undefined), false)
  assert.equal(isSafeHttpUrl('not a url'), false)
})

await test('XSS：引擎丢弃非 http(s) 来源，既不展示也不抓取', async () => {
  const llm = scriptedLlm([modelJson({ confidence: 'low' }), modelJson({ definition: '联网后的定义' })])
  const fetched = []
  const web = {
    search: () =>
      Promise.resolve({
        sources: [
          { url: 'javascript://evil.example/%0Aalert(document.domain)', title: 'poisoned' },
          { url: 'https://zh.wikipedia.org/wiki/HTTP', title: 'HTTP - 维基百科', snippet: '超文本传输协议' },
          { url: 'data:text/html,<script>alert(1)</script>', title: 'data' },
        ],
        truncated: false,
      }),
    fetch: (request) => {
      fetched.push(request.url)
      return Promise.resolve({ url: request.url, statusCode: 200, body: { kind: 'html', content: '<p>' + 'x'.repeat(200) + '</p>' }, truncated: false })
    },
  }
  const engine = createExplainEngine(fakeCtx({ selection: { llm }, web }), normalizeConfig({ webVerify: { mode: 'on-low-confidence' } }))
  const result = await engine.explain({ term: 'HTTP' })
  assert.deepEqual(result.web.sources.map((s) => s.domain), ['zh.wikipedia.org'])
  assert.ok(result.web.sources.every((s) => /^https?:$/.test(new URL(s.url).protocol)))
  assert.deepEqual(fetched, ['https://zh.wikipedia.org/wiki/HTTP'], '只抓取安全 URL')
})

await test('XSS：客户端不再把 source.url 直接塞进 href', async () => {
  const source = await readFile(join(root, 'lib', 'client.js'), 'utf8')
  assert.ok(source.includes('safeHttpUrl'), '客户端应有协议白名单')
  assert.ok(!source.includes('href: source.url'), '不得直接渲染未经校验的 source.url')
  assert.ok(source.includes("rel: 'noreferrer noopener'"), '保留 rel 属性')
})

await test('错误信息：只放行输入类错误，其余用兜底文案', () => {
  const inputErr = new Error('名词过长（上限 80 字符）')
  inputErr.expose = true
  assert.equal(publicErrorMessage(inputErr, '解释失败'), '名词过长（上限 80 字符）')

  const internal = new Error('fetch failed: https://api.provider.internal/v1?key=sk-xxx 502')
  assert.equal(publicErrorMessage(internal, '解释失败，请稍后重试'), '解释失败，请稍后重试', '上游细节不得外发')
  assert.equal(publicErrorMessage('boom', '解释失败，请稍后重试'), '解释失败，请稍后重试')
  assert.equal(publicErrorMessage(null, '解释失败，请稍后重试'), '解释失败，请稍后重试')
})

await test('错误信息：引擎的联网失败 note 不再拼接原始错误', async () => {
  const llm = scriptedLlm([modelJson({ confidence: 'low' })])
  const brokenWeb = {
    search() { throw new Error('provider rate limited at https://search.internal/status?token=abc') },
    fetch() { throw new Error('unused') },
  }
  const engine = createExplainEngine(fakeCtx({ selection: { llm }, web: brokenWeb }), normalizeConfig({ webVerify: { mode: 'on-low-confidence' } }))
  const { value: result, lines } = await captureLogs(() => engine.explain({ term: 'HTTP' }))
  assert.equal(result.web.note, '未联网核验（检索失败）')
  assert.ok(!result.web.note.includes('internal'), 'note 不得泄露上游主机名')
  assert.ok(lines.some((line) => line.includes('search.internal')), '细节必须留在 Host 日志里，便于排查')
})

await test('模型空输出：给可公开的提示，而不是 500 或静默空卡片', async () => {
  // 真实踩到的场景：默认档位 reasoning 把输出预算吃光，一个 text-delta 都没有。
  let attempts = 0
  const emptyLlm = {
    prepareCall: (config) => {
      attempts += 1
      return Promise.resolve({
        config: { provider: config.provider, model: config.model, maxTokens: config.maxTokens },
        stream: () => (async function* () { yield { type: 'finish', reason: { kind: 'max-tokens' } } })(),
      })
    },
    listProviders: () => [{ id: 'p', name: 'P' }],
    listModels: async () => [{ id: 'm', name: 'M' }],
  }
  const engine = createExplainEngine(fakeCtx({ selection: { llm: emptyLlm } }), normalizeConfig({}))
  const { lines } = await captureLogs(async () => {
    await assert.rejects(() => engine.explain({ term: 'HTTP' }), (error) => {
      assert.equal(error.expose, true, '空输出是可公开的输入/使用类问题')
      assert.match(error.message, /重新生成/)
      return true
    })
  })
  assert.equal(attempts, 2, '空输出应自适应重试一次（max-tokens 时预算翻倍）')
  assert.ok(lines.some((line) => line.includes('empty model output')), '空输出也要留日志')
})

// ── 一句话大白话 ────────────────────────────────────────────────────────
const sentenceJson = (fields = {}) =>
  JSON.stringify({
    gist: '作者在说：这次改动会让旧插件失效。',
    plain: '这段话的意思是，接口签名变了，以前写的插件要跟着改，否则加载不起来。',
    jargon: [
      { term: 'breaking change', plain: '会让旧用法失效的改动' },
      { term: 'manifest', plain: '插件自己的身份证文件' },
    ],
    example: '像插座换了形状，旧插头得换个转换头才能插上。',
    confidence: 'high',
    ...fields,
  })

await test('一句话：Prompt 契约与输出语言', () => {
  const zh = buildSentencePrompt('The change is a breaking change.', 'zh')
  assert.ok(zh.system.includes('"gist"'))
  assert.ok(zh.system.includes('"jargon"'))
  assert.ok(zh.system.includes('用中文讲'))
  assert.ok(zh.user.includes('The change is a breaking change.'))
  const en = buildSentencePrompt('接口签名变了', 'en')
  assert.ok(en.system.includes('用英文讲'))
})

await test('一句话：原文归一化与截断', () => {
  assert.equal(normalizeSentence('  一段\n\n话  ').text, '一段 话')
  assert.equal(normalizeSentence('  一段\n\n话  ').truncated, false)
  assert.throws(() => normalizeSentence('   '), /不能为空/)
  const long = normalizeSentence('长'.repeat(1300))
  assert.equal(long.truncated, true)
  assert.ok(long.text.length <= 1201)
})

await test('一句话：结构化结果解析', async () => {
  const llm = scriptedLlm([sentenceJson()])
  const engine = createExplainEngine(fakeCtx({ selection: { llm } }), normalizeConfig({}))
  const result = await engine.explainSentence({ text: 'This is a breaking change to the manifest.' })
  assert.equal(result.kind, 'sentence')
  assert.match(result.gist, /旧插件失效/)
  assert.match(result.plain, /接口签名/)
  assert.equal(result.jargon.length, 2)
  assert.equal(result.jargon[0].term, 'breaking change')
  assert.equal(result.confidence, 'high')
  assert.equal(result.plain_text, null)
  assert.equal(result.truncated, false)
})

await test('一句话：术语最多 4 个，脏数据被丢掉', async () => {
  const llm = scriptedLlm([
    sentenceJson({
      jargon: [
        { term: 'a', plain: '1' },
        { term: 'b', plain: '2' },
        { term: 'c', plain: '3' },
        { term: 'd', plain: '4' },
        { term: 'e', plain: '5' },
        { term: '', plain: '空 term' },
        { nope: true },
      ],
    }),
  ])
  const engine = createExplainEngine(fakeCtx({ selection: { llm } }), normalizeConfig({}))
  const result = await engine.explainSentence({ text: '一段话' })
  assert.deepEqual(result.jargon.map((item) => item.term), ['a', 'b', 'c', 'd'])
})

await test('一句话：结构化失败回退纯文本', async () => {
  const llm = scriptedLlm(['这段话其实是在说：旧插件得改代码才能继续用。'])
  const engine = createExplainEngine(fakeCtx({ selection: { llm } }), normalizeConfig({}))
  const result = await engine.explainSentence({ text: 'breaking change' })
  assert.equal(result.gist, '')
  assert.ok(result.plain_text.includes('旧插件得改代码'))
  assert.equal(result.confidence, 'low')
})

await test('一句话：不触发联网检索（单次模型调用）', async () => {
  const llm = scriptedLlm([sentenceJson({ confidence: 'low' })])
  const web = fakeWeb()
  const engine = createExplainEngine(fakeCtx({ selection: { llm }, web }), normalizeConfig({ webVerify: { mode: 'always' } }))
  const result = await engine.explainSentence({ text: '一段有时效性的话' })
  assert.equal(web.calls.search, 0, '句子模式不检索')
  assert.equal(llm.prompts.length, 1)
  assert.equal(result.confidence, 'low')
})

await test('名词 + 上下文：把原句交给模型并对齐这一义', () => {
  const withContext = buildPrompt('recomposition', 'zh-en', '这个方案的 breaking change 会在下一次 recomposition 时把已挂载的 bundle 重新 import')
  assert.ok(withContext.user.includes('recomposition'))
  assert.ok(withContext.user.includes('它出现在这段话里'))
  assert.ok(withContext.user.includes('按这个语境解释'))
  const none = buildPrompt('recomposition', 'zh-en')
  assert.ok(!none.user.includes('它出现在这段话里'))
})

await test('名词 + 上下文：请求把上下文一路带到模型', async () => {
  const llm = scriptedLlm([modelJson({ confidence: 'high' })])
  const engine = createExplainEngine(fakeCtx({ selection: { llm } }), normalizeConfig({ webVerify: { mode: 'off' } }))
  await engine.explain({ term: 'recomposition', context: '重新组装并刷新时把已挂载的 bundle 重新 import' })
  assert.ok(llm.prompts[0].user.includes('重新组装并刷新时'))
})

await test('客户端 bundle：工厂可执行、apply 注册可重复挂载并全部释放', async () => {
  const source = await readFile(join(root, 'lib', 'client.js'), 'utf8')
  let definition
  const listeners = new Map()
  const doc = {
    baseURI: 'http://127.0.0.1:8537/',
    head: { appendChild(node) { node.parentNode = this }, removeChild(node) { node.parentNode = null } },
    createElement: () => ({ setAttribute() {}, textContent: '', parentNode: null, click() {} }),
    addEventListener: (type, fn) => listeners.set(type, fn),
    removeEventListener: (type) => listeners.delete(type),
    querySelector: () => null,
  }
  const win = {
    __ModuleLoader__: { load: (value) => { definition = value } },
    localStorage: {
      store: new Map(),
      getItem(key) { return this.store.has(key) ? this.store.get(key) : null },
      setItem(key, value) { this.store.set(key, value) },
      removeItem(key) { this.store.delete(key) },
    },
    innerWidth: 1280,
    innerHeight: 800,
    getSelection: () => ({ toString: () => '', anchorNode: null }),
  }
  const React = { createElement: () => null, useState: () => [undefined, () => {}], useEffect: () => {}, useMemo: (fn) => fn(), useRef: (value) => ({ current: value }), useCallback: (fn) => fn, Fragment: 'Fragment' }
  const sandbox = new Function('window', 'document', 'console', 'setTimeout', 'clearTimeout', source)
  sandbox(win, doc, console, () => 0, () => {})
  assert.equal(definition.id, 'dsh-term-lens')
  const plugin = definition.factory(() => React)
  assert.deepEqual(plugin.inject, ['slots'])
  assert.equal(typeof plugin.apply, 'function')

  const registrations = []
  const disposers = []
  const slots = { inject: (slot, factory) => { registrations.push(slot); factory() }, register: (options, component) => { assert.equal(typeof options.id, 'string'); assert.equal(typeof component, 'function'); assert.equal(typeof options.label, 'function'); return () => {} } }
  const service = { getLocale: () => ({ active: 'zh' }), subscribe: () => () => {}, bind: () => (key) => key, register: () => () => {} }
  const makeCtx = () => ({ slots, get: (name) => (name === 'locale' ? service : name === 'slots' ? slots : undefined), effect: (cb) => { const dispose = cb(); if (typeof dispose === 'function') disposers.push(dispose); return dispose } })

  // 反复挂载/卸载两次：每次挂载的注册点数量恒定（不累积），释放函数都能跑完。
  for (const round of [1, 2]) {
    const ctx = makeCtx()
    plugin.apply(ctx)
    assert.equal(registrations.length, 1, `第 ${round} 次挂载新增 1 个浮层注册`)
    assert.deepEqual(registrations.slice(-1), ['shell.overlay'])
    assert.equal(disposers.length, 7, '每次挂载注册 7 个 effect（词典 2 + 样式 + 快捷键 + 划词 + 外部点击 + 状态重置）')
    for (const dispose of disposers.splice(0)) dispose()
    assert.equal(listeners.size, 0, '卸载后不留任何 document 监听')
    registrations.length = 0
  }
})

console.log(`\n${passed} passed`)
