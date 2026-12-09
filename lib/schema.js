/* 由 src/schema.ts 生成 — 请勿直接编辑；改动请写在 src/ 里并运行 pnpm build。 */
/**
 * 名词放大镜 — Cordis `Config` Schema。
 *
 * schemastery 在这里只做两件事：激活时校验 `cordis.patch.yml` 里那一行的
 * `config`，以及给 Plugin Manager / 设置页提供字段说明与默认值。
 * 运行期真正读配置的是 `normalizeConfig()`（`src/config.ts`），它对入参
 * 形状不设假设 —— Schema 校验只在声明了 `Config` 的激活路径生效。
 *
 * 密钥不进这里：本插件不持有任何 API key，联网能力由环境里的 `ctx.web`
 * provider 提供。
 */
import Schema from '@deepseek-ai/schemastery'
import {
  DEFAULT_TRUSTED_DOMAINS,
  DEFAULT_WEB_VERIFY_MODE,
  LANG_DIRECTIONS,
  WEB_VERIFY_MODES,
  WIDGET_POSITIONS,
  WIDGET_SIZES,
} from './config.js'

/** 挂件外观、语言方向、联网核验与历史记录。 */
export const Config = Schema.object({
  widget: Schema.object({
    position: Schema.union([...WIDGET_POSITIONS]).default('bottom-right').description('挂件默认吸附的屏幕角落。'),
    opacity: Schema.number().min(0.2).max(1).step(0.05).default(0.7).description('挂件收起状态的不透明度。'),
    size: Schema.union([...WIDGET_SIZES]).default('medium').description('挂件尺寸档位。'),
  })
    .default({ position: 'bottom-right', opacity: 0.7, size: 'medium' })
    .description('悬浮挂件外观。'),
  lang: Schema.object({
    default: Schema.union([...LANG_DIRECTIONS]).default('zh-en').description('翻译方向：zh-en 中译英，en-zh 英译中。'),
  })
    .default({ default: 'zh-en' })
    .description('默认语言方向。'),
  webVerify: Schema.object({
    mode: Schema.union([...WEB_VERIFY_MODES])
      .default(DEFAULT_WEB_VERIFY_MODE)
      .description('联网补充策略：off 只在点「联网核验」时才联网（最省 token）；on-low-confidence 仅在模型置信度为 low 时联网；always 每次都联网核验。'),
    trusted_domains: Schema.array(Schema.string())
      .default([...DEFAULT_TRUSTED_DOMAINS])
      .description('联网核验时优先抓取正文的可信域名（不含协议前缀，后缀匹配）。'),
  })
    .default({ mode: DEFAULT_WEB_VERIFY_MODE, trusted_domains: [...DEFAULT_TRUSTED_DOMAINS] })
    .description('联网补充：可选增强，依赖环境中已注册的 ctx.web 能力（例如 dsh-free-search）。'),
  history: Schema.object({
    max: Schema.number().step(1).min(0).max(50).default(10).description('面板底部保留的最近查询条数。'),
  })
    .default({ max: 10 })
    .description('历史记录。'),
}).description('名词放大镜：悬浮挂件外观、翻译方向、联网核验与历史记录。')


//# sourceURL=src/schema.ts