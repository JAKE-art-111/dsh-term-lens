/* 由 src/config.ts 生成 — 请勿直接编辑；改动请写在 src/ 里并运行 pnpm build。 */
/**
 * 名词放大镜 (term-lens) — 配置契约与常量（零依赖）。
 *
 * 这个模块被三处共用：
 * - `src/schema.ts` 用它里面的枚举值声明 Cordis `Config` Schema；
 * - `lib/index.js` 用它把用户在 `cordis.patch.yml` 里写的局部配置归一化
 *   成运行期完整配置；
 * - `lib/client.js` 里的默认值（尺寸、不透明度、位置）与它保持一致
 *   （浏览器 bundle 必须自包含，客户端不 import 本模块）。
 *
 * 刻意不 import schemastery：这样引擎与单元测试能在任何 Node 环境里
 * 直接加载它，Schema 单独放在 `src/schema.ts`。
 *
 * 密钥永远不写进源码。联网能力走环境的 `ctx.web` 服务（由
 * dsh-free-search 之类的 provider 插件注册），本插件不保存任何凭据。
 */

/** 挂件吸附方位。 */
export const WIDGET_POSITIONS = ['bottom-right', 'bottom-left', 'top-right', 'top-left']         
/** 挂件尺寸档位（对应图标按钮的像素边长）。 */
export const WIDGET_SIZES = ['small', 'medium', 'large']         
/** 翻译方向：`zh-en` 中译英，`en-zh` 英译中。 */
export const LANG_DIRECTIONS = ['zh-en', 'en-zh']         
/** 联网核验策略（默认 `off`：只在用户点「联网核验」时才联网，省掉第 2 次模型调用）。 */
export const WEB_VERIFY_MODES = ['off', 'on-low-confidence', 'always']         
/** 联网策略的默认值：手动触发最省 token。 */
export const DEFAULT_WEB_VERIFY_MODE = 'off'         
/** 模型置信度取值。 */
export const CONFIDENCE_LEVELS = ['high', 'medium', 'low']         

/** 默认可信域名：命中时优先抓取正文，未命中的结果仍会作为来源链接展示。 */
export const DEFAULT_TRUSTED_DOMAINS = [
  'wikipedia.org',
  'baike.baidu.com',
  'britannica.com',
  'zhihu.com',
  'developer.mozilla.org',
  'docs.python.org',
  'learn.microsoft.com',
  'developer.apple.com',
]         

/** Host 注册的两条路由（浏览器用 document-relative 形式访问）。 */
export const ROUTE_PREFIX = '/term-lens'
export const EXPLAIN_PATH = `${ROUTE_PREFIX}/explain`
export const CONFIG_PATH = `${ROUTE_PREFIX}/config`

/** 解释卡片最多展示的来源条数。 */
export const MAX_SOURCES = 3
/** 单次注入 Prompt 的抓取正文上限（字符）。 */
export const MAX_DOC_CHARS = 2400
/** 一句话大白话：原文长度上限（字符）。 */
export const MAX_SENTENCE_CHARS = 1200
/** 卡片种类：名词解释 / 一句话讲人话。 */
export const CARD_KINDS = ['term', 'sentence']         
/** explain 请求体上限（字节）。 */
export const MAX_BODY_BYTES = 32 * 1024
/**
 * 模型单次回答的 token 上限（名词模式）。
 *
 * 卡片内容（定义/用途/相关概念/例子）最多几百 token，1400 留出余量：
 * 有些模型会先产出 reasoning，预算太小会一个 `text-delta` 都不剩（实测踩过）。
 * 真正省钱靠的是「默认不联网 + 历史复用 + 低推理档位」，不是把这里卡得更小。
 */
export const MAX_OUTPUT_TOKENS = 1400

/**
 * 一句话模式的输出上限：结论 + 复述 + 最多 4 个术语 + 类比，本来就更长；
 * 而且长句会先消耗 reasoning。给足一次到位，比「先失败再翻倍重试」便宜也更快。
 */
export const MAX_SENTENCE_TOKENS = MAX_OUTPUT_TOKENS * 2
/** 一次解释的总超时（毫秒）。 */
export const EXPLAIN_TIMEOUT_MS = 60_000

/** 运行期归一化后的配置形状。 */
                                 
                                                                                                               
                                                     
                                                                                   
                          
 

/** 取数组里第一个合法值，否则回到 fallback。 */
function pick                  (candidates              , value         , fallback   )    {
  return typeof value === 'string' && (candidates                     ).includes(value) ? (value     ) : fallback
}

/** 取有限数值并夹在区间内。 */
function clampNumber(value         , fallback        , min        , max        )         {
  const parsed = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : Number.NaN
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, parsed))
}

/** 读一个可能不存在的子对象。 */
function section(value         )                          {
  return typeof value === 'object' && value !== null ? (value                           ) : {}
}

/**
 * 把 Loader 交来的、可能只写了一部分的配置补成完整配置。
 *
 * 这里再兜一次底：Schema 校验只在声明了 `Config` 的激活路径生效，而
 * `apply()` 也可能被测试或 `--patch` 直接调用，所以运行期不假设入参形状。
 */
export function normalizeConfig(raw         )                 {
  const root = section(raw)
  const widget = section(root.widget)
  const lang = section(root.lang)
  const webVerify = section(root.webVerify)
  const history = section(root.history)
  const domains = Array.isArray(webVerify.trusted_domains)
    ? webVerify.trusted_domains.filter((item)                 => typeof item === 'string' && item.trim() !== '').map((item) => item.trim().toLowerCase())
    : [...DEFAULT_TRUSTED_DOMAINS]
  return {
    widget: {
      position: pick(WIDGET_POSITIONS, widget.position, 'bottom-right'),
      opacity: clampNumber(widget.opacity, 0.7, 0.2, 1),
      size: pick(WIDGET_SIZES, widget.size, 'medium'),
    },
    lang: { default: pick(LANG_DIRECTIONS, lang.default, 'zh-en') },
    webVerify: {
      mode: pick(WEB_VERIFY_MODES, webVerify.mode, DEFAULT_WEB_VERIFY_MODE),
      trusted_domains: domains.length > 0 ? domains : [...DEFAULT_TRUSTED_DOMAINS],
    },
    history: { max: Math.round(clampNumber(history.max, 10, 0, 50)) },
  }
}

/** 挂件尺寸档位到像素边长的映射（客户端同一张表，见 `lib/client.js`）。 */
export const WIDGET_SIZE_PX                                                = {
  small: 40,
  medium: 50,
  large: 60,
}


//# sourceURL=src/config.ts