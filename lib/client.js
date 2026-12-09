/* 由 src/client.ts 生成 — 请勿直接编辑；改动请写在 src/ 里并运行 pnpm build。 */
/**
 * 名词放大镜 — Client 半边（浏览器 bundle）。
 *
 * 这份源码按「脚本」形态编写：打包产物必须能被 `window.__ModuleLoader__`
 * 直接注册，因此文件里没有 import/export，React 由 factory 的 `require`
 * 拿到。构建脚本只做类型擦除（`module.stripTypeScriptTypes`），不做打包，
 * 所以这里必须自包含。
 *
 * 结构：
 * - `store`：挂件开合、划词结果的唯一状态源（快捷键、点击、组件共享）；
 * - `TermLensWidget`：悬浮放大镜 + 圆角卡片面板（可拖拽、缩放过渡、Tab 历史/收藏）；
 * - `apply(ctx)`：注册样式、全局监听（快捷键 / 划词）、slot 占位与 locale 词典。
 *
 * 所有资源都通过 `ctx.effect` 注册，卸载时全部回收；组件不向
 * `document.body` 追加任何节点（下载用离屏 <a>）。
 */

                         
                           
                        
                       
                      
                                                                
                                                

window.__ModuleLoader__.load({
  id: 'dsh-term-lens',
  factory(require                     ) {
    const React = require('react')
    const h = React.createElement

    // ── 类型（运行时不存在）──────────────────────────────────────────────
                         
                           
     
                             
                 
                    
                    
     
                             
                   
                  
                  
                        
                   
                             
                     
                         
                        
                               
                                                                        
                                                
                        
     
                          
                  
                   
     
                              
                  
                  
                        
                  
                   
                          
                     
                        
                               
                                                
                        
     
    /** 卡片结果：名词解释或一句话大白话。 */
                                                   
                                   
                            
                
                                         
                   
                
                       
     
                            
                                                                 
                               
                                                            
                              
     
                           
                           
                                                
     
                          
                          
                          
     
                          
                   
                       
     

    // ── 常量 ────────────────────────────────────────────────────────────
    const NS = 'term-lens'
    const ROUTE_PREFIX = 'term-lens'
    const STORAGE = {
      position: 'term-lens:position',
      history: 'term-lens:history',
      favorites: 'term-lens:favorites',
      lang: 'term-lens:lang',
      mode: 'term-lens:mode',
    }
    const SIZE_PX            = { small: '40', medium: '50', large: '60' }
    const SIZE_ICON            = { small: '20', medium: '24', large: '28' }
    /** 拖拽判定阈值：小于它算点击，大于它算拖拽。 */
    const DRAG_THRESHOLD = 4
    /** 划词最多接住多少字符：一段话也要能整段丢进来。 */
    const SELECTION_MAX = 800
    /** 划词超过这个长度就自动切到「一句话」模式。 */
    const SENTENCE_HINT_LENGTH = 24
    /** 名词模式下超过这个长度就按一句话处理（避免 80 字上限报错）。 */
    const TERM_MAX_LENGTH = 80
    /** 历史/收藏 chip 与卡片标题里显示的原文截断长度。 */
    const LABEL_MAX = 34

    const DICT                                   = {
      zh: {
        title: '名词放大镜',
        subtitle: '选中或输入一个名词，看它到底指什么',
        subtitleSentence: '选中或粘贴一段看不太懂的话，我把它讲成大白话',
        placeholder: '输入名词，回车解释…',
        placeholderSentence: '粘贴一句看不懂的话，回车讲人话…',
        explain: '解释',
        plainAction: '讲人话',
        modeTerm: '名词',
        modeSentence: '一句话',
        gistLabel: '一句话',
        plainLabel: '大白话',
        jargonLabel: '术语',
        analogy: '打个比方',
        jargonHint: '点术语可以继续查它',
        truncatedNote: '原文过长，只讲了前一段',
        loading: '正在解释…',
        definition: '定义',
        usage: '用途',
        related: '相关概念',
        example: '例子',
        translation: '翻译',
        sources: '来源',
        confidence: '置信度',
        fav: '收藏',
        faved: '已收藏',
        unfav: '取消收藏',
        exportMd: '导出 Markdown',
        history: '历史',
        favorites: '收藏',
        emptyHistory: '还没有查询记录',
        emptyFavorites: '还没有收藏；解释卡片右上角可以收藏',
        fromSelection: '用选中的「{term}」查询',
        error: '出错了',
        close: '收起',
        hint: 'Ctrl+Shift+L 呼出/收起 · 拖动放大镜可移动',
        clearHistory: '清空历史',
        remove: '移除',
        offline: '未联网核验',
        verified: '已联网核验',
        plainFallback: '模型没有返回结构化结果，以下为原文',
        high: '高',
        medium: '中',
        low: '低',
        emptyTerm: '先输入一个名词',
        webSearch: '联网核验',
        reused: '已复用本地历史结果，没有调用模型',
        regenerate: '重新生成',
        modelLabel: '模型',
        costHint: '（调用计入余额）',
        copy: '复制',
        copied: '已复制',
      },
      en: {
        title: 'Term Lens',
        subtitle: 'Select or type a term to see what it really means',
        subtitleSentence: 'Select or paste a confusing sentence and get it in plain words',
        placeholder: 'Type a term, press Enter…',
        placeholderSentence: 'Paste a confusing sentence, press Enter…',
        explain: 'Explain',
        plainAction: 'Plain',
        modeTerm: 'Term',
        modeSentence: 'Sentence',
        gistLabel: 'In one line',
        plainLabel: 'Plain language',
        jargonLabel: 'Jargon',
        analogy: 'Think of it like',
        jargonHint: 'Click a term to look it up',
        truncatedNote: 'The text was long; only the beginning was explained',
        loading: 'Explaining…',
        definition: 'Definition',
        usage: 'Usage',
        related: 'Related',
        example: 'Example',
        translation: 'Translation',
        sources: 'Sources',
        confidence: 'Confidence',
        fav: 'Favourite',
        faved: 'Favourited',
        unfav: 'Unfavourite',
        exportMd: 'Export Markdown',
        history: 'History',
        favorites: 'Favourites',
        emptyHistory: 'No lookups yet',
        emptyFavorites: 'No favourites yet — use the star on a card',
        fromSelection: 'Look up “{term}”',
        error: 'Something went wrong',
        close: 'Collapse',
        hint: 'Ctrl+Shift+L to toggle · drag the lens to move it',
        clearHistory: 'Clear history',
        remove: 'Remove',
        offline: 'Not web-verified',
        verified: 'Web-verified',
        plainFallback: 'The model returned no structured result; raw text follows',
        high: 'high',
        medium: 'medium',
        low: 'low',
        emptyTerm: 'Type a term first',
        webSearch: 'Web verify',
        reused: 'Reused the local history entry — no model call',
        regenerate: 'Regenerate',
        modelLabel: 'Model',
        costHint: '(billed to your balance)',
        copy: 'Copy',
        copied: 'Copied',
      },
    }

    // ── 小工具 ──────────────────────────────────────────────────────────
    function safeParse   (raw     , fallback   )    {
      if (typeof raw !== 'string' || raw === '') return fallback
      try {
        const parsed = JSON.parse(raw)
        return parsed === null || parsed === undefined ? fallback : (parsed     )
      } catch {
        return fallback
      }
    }

    function readJson   (key        , fallback   )    {
      try {
        return safeParse(window.localStorage.getItem(key), fallback)
      } catch {
        return fallback
      }
    }

    function writeJson(key        , value     )          {
      try {
        window.localStorage.setItem(key, JSON.stringify(value))
        return true
      } catch {
        return false
      }
    }

    function removeKey(key        )       {
      try {
        window.localStorage.removeItem(key)
      } catch {
        /* 忽略：隐私模式下 localStorage 可能不可写 */
      }
    }

    /**
     * 读历史/收藏，并把旧版本（只有 `{term, at, result}`）的条目迁移成
     * `{kind, label, at, result}`：升级插件后旧数据不会显示成 `undefined`。
     */
    function readEntries(key        )                 {
      const raw = readJson       (key, [])
      if (!Array.isArray(raw)) return []
      const out                 = []
      for (const item of raw) {
        if (!item || typeof item !== 'object') continue
        const result = item.result
        if (!result || typeof result !== 'object') continue
        const kind       = item.kind === 'sentence' || result.kind === 'sentence' ? 'sentence' : 'term'
        const label =
          typeof item.label === 'string' && item.label !== ''
            ? item.label
            : kind === 'sentence'
              ? labelOfString(typeof result.text === 'string' ? result.text : '')
              : typeof result.term === 'string'
                ? result.term
                : ''
        if (label === '') continue
        out.push({ kind, label, at: typeof item.at === 'number' ? item.at : Date.now(), result })
      }
      return out
    }

    /** 把 term-lens 路由拼成 document-relative URL（跟随页面的挂载路径）。 */
    function routeUrl(path        )         {
      try {
        return new URL(`${ROUTE_PREFIX}/${path}`, document.baseURI).toString()
      } catch {
        return `/${ROUTE_PREFIX}/${path}`
      }
    }

    /** 调 Host 半边；失败抛带可读原因的 Error。 */
    async function callHost(path        , body      )               {
      const init      = { headers: { accept: 'application/json' } }
      if (body !== undefined) {
        init.method = 'POST'
        init.headers['content-type'] = 'application/json'
        init.body = JSON.stringify(body)
      }
      const response = await fetch(routeUrl(path), init)
      if (response.status === 401 || response.status === 403) {
        throw new Error(`host rejected the request (${response.status}) — refresh the page to renew the session cookie`)
      }
      const data = await response.json().catch(() => null)
      if (!response.ok) throw new Error((data && data.error) || `HTTP ${response.status}`)
      if (data && data.ok === false) throw new Error(data.error || 'request failed')
      return data
    }

    // ── 状态源：快捷键、点击、组件共用一个 ────────────────────────────────
    const store = {
      state: { open: false, selection: '' }              ,
      listeners: new Set            (),
      subscribe(listener            )             {
        this.listeners.add(listener)
        return () => {
          this.listeners.delete(listener)
        }
      },
      emit()       {
        for (const listener of [...this.listeners]) {
          try {
            listener()
          } catch (error) {
            console.error('[term-lens] store listener failed', error)
          }
        }
      },
      patch(next                     )       {
        let changed = false
        for (const key of Object.keys(next)                           ) {
          if (this.state[key] !== next[key]) {
            ;(this.state       )[key] = next[key]
            changed = true
          }
        }
        if (changed) this.emit()
      },
      toggle()       {
        this.patch({ open: !this.state.open })
      },
      reset()       {
        this.state = { open: false, selection: '' }
        this.listeners.clear()
      },
    }

    /** 订阅 store 的 React hook。 */
    function useStore()             {
      const [state, setState] = React.useState(store.state)
      React.useEffect(() => store.subscribe(() => setState({ ...store.state })), [])
      return state
    }

    /** 订阅 locale 变化，返回翻译函数（词条缺失时用本地词典兜底）。 */
    function useTranslate(ctx     )                                            {
      const [revision, setRevision] = React.useState(0)
      React.useEffect(() => {
        const locale = ctx.get('locale')
        if (!locale || typeof locale.subscribe !== 'function') return undefined
        return locale.subscribe(() => setRevision((value        ) => value + 1))
      }, [])
      return React.useMemo(() => {
        const locale = ctx.get('locale')
        const active = locale && typeof locale.getLocale === 'function' ? String(locale.getLocale().active || 'zh') : 'zh'
        const dict = active.toLowerCase().indexOf('zh') === 0 ? DICT.zh : DICT.en
        const bound = locale && typeof locale.bind === 'function' ? locale.bind(NS) : undefined
        return (key        , vars            ) => {
          let text = dict[key] === undefined ? key : dict[key]
          if (bound) {
            const fromService = bound(key)
            if (typeof fromService === 'string' && fromService !== key) text = fromService
          }
          if (vars) {
            for (const name of Object.keys(vars)) text = text.split(`{${name}}`).join(vars[name])
          }
          return text
        }
      }, [revision])
    }

    // ── 样式（宿主主题 token；不写死颜色）───────────────────────────────
    const CSS = `
.tl-root{position:fixed;z-index:2147483000;display:flex;flex-direction:column;align-items:flex-end;gap:10px;font:inherit;color:var(--dsw-alias-label-primary);pointer-events:none}
.tl-root[data-corner="bottom-right"]{right:20px;bottom:20px}
.tl-root[data-corner="bottom-left"]{left:20px;bottom:20px;align-items:flex-start}
.tl-root[data-corner="top-right"]{right:20px;top:20px}
.tl-root[data-corner="top-left"]{left:20px;top:20px;align-items:flex-start}
.tl-lens{pointer-events:auto;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--dsw-alias-border-l2);border-radius:999px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-brand-primary);box-shadow:0 6px 20px rgba(0,0,0,.18);cursor:grab;transition:opacity .16s ease,transform .16s ease,box-shadow .16s ease;backdrop-filter:blur(6px);touch-action:none}
.tl-lens:hover,.tl-lens:focus-visible{opacity:1!important;transform:translateY(-1px) scale(1.06);box-shadow:0 10px 28px rgba(0,0,0,.24);outline:none}
.tl-lens[data-dragging="1"]{cursor:grabbing;transition:none}
.tl-card{pointer-events:auto;width:min(360px,calc(100vw - 40px));max-height:min(70vh,560px);display:flex;flex-direction:column;border:1px solid var(--dsw-alias-border-l1);border-radius:16px;background:var(--dsw-alias-bg-layer-1);box-shadow:0 18px 48px rgba(0,0,0,.26);overflow:hidden;transform-origin:bottom right;animation:tl-pop .16s ease-out}
.tl-root[data-corner^="bottom-left"] .tl-card,.tl-root[data-corner^="top-left"] .tl-card{transform-origin:bottom left}
@keyframes tl-pop{from{opacity:0;transform:scale(.92) translateY(6px)}to{opacity:1;transform:scale(1) translateY(0)}}
.tl-head{display:flex;align-items:center;gap:8px;padding:12px 12px 8px}
.tl-head-title{font-size:13px;font-weight:600;letter-spacing:.01em;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tl-icon-btn{border:none;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;border-radius:8px;width:26px;height:26px;display:inline-flex;align-items:center;justify-content:center;font-size:14px;line-height:1}
.tl-icon-btn:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.tl-form{display:flex;gap:8px;padding:0 12px 10px;align-items:flex-end}
.tl-input,.tl-textarea{box-sizing:border-box}
.tl-input{flex:1;min-width:0;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);padding:7px 10px;font-size:13px;outline:none}
.tl-input:focus{border-color:var(--dsw-alias-brand-primary)}
.tl-textarea{flex:1;min-width:0;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);padding:7px 10px;font:inherit;font-size:13px;line-height:1.5;outline:none;resize:none;max-height:96px;overflow:auto}
.tl-textarea:focus{border-color:var(--dsw-alias-brand-primary)}
.tl-gist{font-size:14px;line-height:1.6;font-weight:600;margin:0 0 2px;color:var(--dsw-alias-label-primary)}
.tl-origin{font-size:11px;line-height:1.5;color:var(--dsw-alias-label-secondary);margin:0 0 8px;padding-left:8px;border-left:2px solid var(--dsw-alias-border-l2);max-height:52px;overflow:hidden}
.tl-submit{border:none;border-radius:10px;background:var(--dsw-alias-brand-primary);color:#fff;font-size:13px;padding:7px 12px;height:32px;align-self:flex-end;cursor:pointer;white-space:nowrap}
.tl-submit[disabled]{opacity:.55;cursor:default}
.tl-chip{border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);border-radius:999px;font-size:11px;padding:3px 9px;cursor:pointer;white-space:nowrap}
.tl-chip:hover{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary)}
.tl-chip[data-on="1"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
.tl-select-chip{border:1px dashed var(--dsw-alias-brand-primary);background:transparent;color:var(--dsw-alias-brand-primary);border-radius:999px;font-size:11px;padding:3px 9px;cursor:pointer;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tl-body{padding:0 12px;overflow:auto;flex:1;min-height:0}
.tl-section{margin:0 0 8px}
.tl-label{font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:var(--dsw-alias-label-secondary);margin-bottom:2px}
.tl-text{font-size:13px;line-height:1.6;margin:0;word-break:break-word;color:var(--dsw-alias-label-primary)}
.tl-raw{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;line-height:1.55;white-space:pre-wrap;word-break:break-word;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:8px;max-height:220px;overflow:auto;margin:0}
.tl-term-row{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;margin-bottom:6px}
.tl-term{font-size:15px;font-weight:650}
.tl-trans{margin-left:auto;font-size:12px;color:var(--dsw-alias-label-secondary);font-style:italic;max-width:50%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tl-badge{font-size:10px;border-radius:999px;padding:2px 7px;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary)}
.tl-badge[data-level="low"]{border-color:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-state-warn-primary)}
.tl-badge[data-level="high"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
.tl-related{display:flex;gap:6px;flex-wrap:wrap}
.tl-sources{display:flex;flex-direction:column;gap:4px;margin:2px 0 0;padding:0;list-style:none}
.tl-source{font-size:11px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tl-source a{color:var(--dsw-alias-brand-primary);text-decoration:none}
.tl-source a:hover{text-decoration:underline}
.tl-webnote{font-size:11px;color:var(--dsw-alias-state-idle-primary)}
.tl-foot{border-top:1px solid var(--dsw-alias-border-l1);padding:8px 12px 10px;display:flex;flex-direction:column;gap:8px;background:var(--dsw-alias-bg-layer-1)}
.tl-foot-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.tl-tabs{display:flex;gap:4px;margin-right:auto}
.tl-tab{border:none;background:transparent;color:var(--dsw-alias-label-secondary);font-size:12px;padding:3px 8px;border-radius:8px;cursor:pointer}
.tl-tab[data-active="1"]{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.tl-empty{font-size:12px;color:var(--dsw-alias-label-secondary);padding:6px 0}
.tl-history{display:flex;gap:6px;flex-wrap:wrap;max-height:76px;overflow:auto}
.tl-note{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11px;line-height:1.4;color:var(--dsw-alias-state-idle-primary);padding:2px 0 8px}
.tl-note-chip{border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-brand-primary);border-radius:999px;font-size:11px;padding:1px 8px;cursor:pointer}
.tl-note-chip:hover{border-color:var(--dsw-alias-brand-primary)}
.tl-error{color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:1.5;padding:6px 0;word-break:break-word}
.tl-hint{font-size:10px;color:var(--dsw-alias-state-idle-primary);padding:0 12px 8px}
.tl-dot{width:5px;height:5px;border-radius:999px;background:var(--dsw-alias-brand-primary);animation:tl-pulse 1s ease-in-out infinite}
@keyframes tl-pulse{0%,100%{opacity:.3}50%{opacity:1}}
.tl-loading{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--dsw-alias-label-secondary);padding:10px 0}
`

    /** 放大镜图标（内联 SVG，随字号缩放）。 */
    function lensIcon(size        )      {
      return h(
        'svg',
        { viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', focusable: 'false' },
        h('circle', { cx: 10.5, cy: 10.5, r: 6.5, fill: 'none', stroke: 'currentColor', strokeWidth: 2 }),
        h('line', { x1: 15.4, y1: 15.4, x2: 21, y2: 21, stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' }),
      )
    }

    /** 译文与名词相同（例如英文名词按「中→英」翻译）时不重复展示。 */
    function distinctTranslation(term        , translation        )         {
      if (typeof translation !== 'string') return ''
      const value = translation.trim()
      if (value === '') return ''
      return value.toLowerCase() === String(term).trim().toLowerCase() ? '' : value
    }

    /** 当前界面语言是不是中文（决定一句话大白话用哪种语言讲）。 */
    function localeIsChinese()          {
      try {
        const locale = widgetCtx ? widgetCtx.get('locale') : undefined
        const active = locale && typeof locale.getLocale === 'function' ? String(locale.getLocale().active || 'zh') : 'zh'
        return active.toLowerCase().indexOf('zh') === 0
      } catch {
        return true
      }
    }

    /** 历史/收藏 chip 与卡片标题显示的短标签。 */
    function labelOfString(text        )         {
      const flat = String(text || '').replace(/\s+/g, ' ').trim()
      return flat.length > LABEL_MAX ? `${flat.slice(0, LABEL_MAX)}…` : flat
    }

    /**
     * 查询缓存键：同样的模式 + 同样的文本（名词还要同样的翻译方向）就是同一次查询。
     * 命中历史/收藏时直接复用结果，不调用模型 —— 这是最直接的省 token 手段。
     */
    function cacheKeyOf(kind        , value        , direction        )         {
      return kind === 'sentence' ? `s|${value.trim()}` : `t|${value.trim().toLowerCase()}|${direction}`
    }

    /** 在历史与收藏里找同一次查询的结果（最新的在前）。 */
    function findCached(entries                , kind      , value        , direction        )                           {
      const key = cacheKeyOf(kind, value, direction)
      for (const entry of entries) {
        const entryValue =
          entry.kind === 'sentence'
            ? String((entry.result                  ).text || '')
            : String((entry.result                 ).term || entry.label || '')
        const entryDirection = entry.kind === 'sentence' ? '' : String((entry.result                 ).lang || '')
        if (cacheKeyOf(entry.kind, entryValue, entryDirection) === key) return entry
      }
      return undefined
    }

    /**
     * 只有当 URL 的协议是 http/https 时才允许它成为 `href`。
     *
     * 来源 URL 来自搜索提供方（第三方数据）。`javascript://host/%0Acode` 能被 WHATWG
     * 解析出非空 hostname，所以「域名非空」不足以防住它；React 18 也不会为 href 做协议
     * 白名单。这里返回原值或空串，调用方据此决定渲染 `<a>` 还是纯文本。
     */
    function safeHttpUrl(url         )         {
      if (typeof url !== 'string' || url.trim() === '') return ''
      try {
        const parsed = new URL(url)
        return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? url : ''
      } catch {
        return ''
      }
    }

    // ── 卡片：一句话大白话 ──────────────────────────────────────────────
    function SentenceCard(props     )      {
      const { result, t, onTerm, onFavorite, favorited } = props
      const confidence = typeof result.confidence === 'string' ? result.confidence : 'medium'
      const plain = typeof result.plain_text === 'string' && result.plain_text !== ''
      const jargon               = Array.isArray(result.jargon) ? result.jargon : []
      return h(
        'div',
        null,
        h(
          'div',
          { className: 'tl-term-row' },
          h('span', { className: 'tl-badge', 'data-level': confidence }, `${t('confidence')} ${t(confidence)}`),
          h('button', {
            className: 'tl-icon-btn',
            type: 'button',
            title: favorited ? t('unfav') : t('fav'),
            'aria-label': favorited ? t('unfav') : t('fav'),
            onClick: () => onFavorite(result),
          }, favorited ? '★' : '☆'),
        ),
        h('p', { className: 'tl-origin', title: result.text }, result.text),
        plain
          ? h(
              'div',
              { className: 'tl-section' },
              h('div', { className: 'tl-label' }, t('plainFallback')),
              h('pre', { className: 'tl-raw' }, result.plain_text),
            )
          : h(
              'div',
              null,
              result.gist
                ? h(
                    'div',
                    { className: 'tl-section' },
                    h('div', { className: 'tl-label' }, t('gistLabel')),
                    h('p', { className: 'tl-gist' }, result.gist),
                  )
                : null,
              result.plain
                ? h(
                    'div',
                    { className: 'tl-section' },
                    h('div', { className: 'tl-label' }, t('plainLabel')),
                    h('p', { className: 'tl-text' }, result.plain),
                  )
                : null,
              jargon.length > 0
                ? h(
                    'div',
                    { className: 'tl-section' },
                    h('div', { className: 'tl-label' }, t('jargonLabel')),
                    h(
                      'div',
                      { className: 'tl-related' },
                      ...jargon.map((item) =>
                        h(
                          'button',
                          {
                            key: item.term,
                            className: 'tl-chip',
                            type: 'button',
                            title: `${item.term}：${item.plain}（${t('jargonHint')}）`,
                            onClick: () => onTerm(item.term, result.text),
                          },
                          `${item.term} · ${item.plain}`,
                        ),
                      ),
                    ),
                  )
                : null,
              result.example
                ? h(
                    'div',
                    { className: 'tl-section' },
                    h('div', { className: 'tl-label' }, t('analogy')),
                    h('p', { className: 'tl-text' }, result.example),
                  )
                : null,
            ),
        result.truncated ? h('div', { className: 'tl-webnote' }, t('truncatedNote')) : null,
      )
    }

    // ── 卡片 ────────────────────────────────────────────────────────────
    function ResultCard(props     )      {
      const { result, t, onTerm, onFavorite, favorited } = props
      const confidence = typeof result.confidence === 'string' ? result.confidence : 'medium'
      const plain = typeof result.plain_text === 'string' && result.plain_text !== ''
      const translation = distinctTranslation(result.term, result.translation)
      return h(
        'div',
        null,
        h(
          'div',
          { className: 'tl-term-row' },
          h('span', { className: 'tl-term' }, result.term),
          h('span', { className: 'tl-badge', 'data-level': confidence }, `${t('confidence')} ${t(confidence)}`),
          h('button', {
            className: 'tl-icon-btn',
            type: 'button',
            title: favorited ? t('unfav') : t('fav'),
            'aria-label': favorited ? t('unfav') : t('fav'),
            onClick: () => onFavorite(result),
          }, favorited ? '★' : '☆'),
          result.translation && translation ? h('span', { className: 'tl-trans', title: translation }, translation) : null,
        ),
        plain
          ? h(
              'div',
              { className: 'tl-section' },
              h('div', { className: 'tl-label' }, t('plainFallback')),
              h('pre', { className: 'tl-raw' }, result.plain_text),
            )
          : h(
              'div',
              null,
              h('div', { className: 'tl-section' }, h('div', { className: 'tl-label' }, t('definition')), h('p', { className: 'tl-text' }, result.definition)),
              result.usage ? h('div', { className: 'tl-section' }, h('div', { className: 'tl-label' }, t('usage')), h('p', { className: 'tl-text' }, result.usage)) : null,
              result.related_terms && result.related_terms.length
                ? h(
                    'div',
                    { className: 'tl-section' },
                    h('div', { className: 'tl-label' }, t('related')),
                    h(
                      'div',
                      { className: 'tl-related' },
                      ...result.related_terms.map((term        ) =>
                        h('button', { key: term, className: 'tl-chip', type: 'button', onClick: () => onTerm(term) }, term),
                      ),
                    ),
                  )
                : null,
              result.example
                ? h('div', { className: 'tl-section' }, h('div', { className: 'tl-label' }, t('example')), h('p', { className: 'tl-text' }, result.example))
                : null,
            ),
        h(
          'div',
          { className: 'tl-section' },
          h('div', { className: 'tl-label' }, t('sources')),
          h('div', { className: 'tl-webnote' }, result.web && result.web.verified ? t('verified') : (result.web && result.web.note) || t('offline')),
          result.web && result.web.sources && result.web.sources.length
            ? h(
                'ul',
                { className: 'tl-sources' },
                ...result.web.sources.map((source               ) => {
                  const href = safeHttpUrl(source.url)
                  return h(
                    'li',
                    { key: source.url, className: 'tl-source', title: href !== '' ? href : source.domain },
                    // 协议不安全时只渲染域名文本，绝不生成可点击的 href。
                    href !== ''
                      ? h('a', { href, target: '_blank', rel: 'noreferrer noopener' }, source.domain)
                      : h('span', null, source.domain),
                    source.title ? ` — ${source.title}` : '',
                  )
                }),
              )
            : null,
        ),
      )
    }

    // ── 挂件主体 ────────────────────────────────────────────────────────
    function TermLensWidget()      {
      const ctx = widgetCtx
      const t = useTranslate(ctx)
      const { open, selection } = useStore()
      const [draft, setDraft] = React.useState('')
      const [mode, setMode] = React.useState      (() => (readJson               (STORAGE.mode, null) === 'sentence' ? 'sentence' : 'term'))
      const [busy, setBusy] = React.useState(false)
      const [result, setResult] = React.useState                  (null)
      /** 卡片上方的一行说明：'reused' 表示这次没有调用模型。 */
      const [note, setNote] = React.useState        ('')
      const [error, setError] = React.useState('')
      const [tab, setTab] = React.useState                      ('card')
      const [host, setHost] = React.useState                   (null)
      const [history, setHistory] = React.useState                (() => readEntries(STORAGE.history))
      const [favorites, setFavorites] = React.useState                (() => readEntries(STORAGE.favorites))
      const [lang, setLang] = React.useState        (() => {
        const saved = readJson               (STORAGE.lang, null)
        return saved === 'zh-en' || saved === 'en-zh' ? saved : ''
      })
      const [forceWeb, setForceWeb] = React.useState                (null)
      const [dragging, setDragging] = React.useState(false)
      const [position, setPosition] = React.useState                                 (() => readJson                                 (STORAGE.position, null))
      const inputRef = React.useRef     (null)
      const dragRef = React.useRef     ({ active: false, moved: false, dx: 0, dy: 0, pointerId: 0 })
      /** 本次会话内的查询记忆（区分 context）：连点同一个 chip 不重复计费。 */
      const sessionCache = React.useRef     (new Map())
      /** 单飞标记：一次只跑一个请求（并发请求 = 重复计费）。 */
      const busyRef = React.useRef         (false)

      /** 挂载时读一次 Host 配置（外观默认值、历史条数、联网可用性）。 */
      React.useEffect(() => {
        let alive = true
        callHost('config')
          .then((data            ) => {
            if (!alive) return
            setHost(data)
            if (lang === '') setLang(data.config.lang.default)
          })
          .catch(() => {
            if (alive) setHost(null)
          })
        return () => {
          alive = false
        }
      }, [])

      /** 打开时聚焦输入框；有划词时预填并按长度自动选模式。 */
      React.useEffect(() => {
        if (!open) return
        if (selection) {
          setDraft(selection)
          // 一整句话显然不是名词：自动切到「一句话」，省一次手动点击。
          if (selection.length > SENTENCE_HINT_LENGTH) setMode('sentence')
          setTab('card')
        }
        const handle = setTimeout(() => {
          if (inputRef.current) inputRef.current.focus()
        }, 30)
        return () => clearTimeout(handle)
      }, [open, selection])

      const maxHistory = host && host.config && host.config.history && Number.isFinite(host.config.history.max) ? Math.max(0, Math.min(50, host.config.history.max)) : 10
      const direction = lang === 'en-zh' ? 'en-zh' : lang === 'zh-en' ? 'zh-en' : host && host.config ? host.config.lang.default : 'zh-en'

      const rememberHistory = React.useCallback(
        (entry              ) => {
          setHistory((previous                ) => {
            const deduped = previous.filter((item) => !(item.kind === entry.kind && item.label === entry.label))
            const next = [entry, ...deduped].slice(0, Math.max(1, maxHistory))
            writeJson(STORAGE.history, next)
            return next
          })
        },
        [maxHistory],
      )

      /**
       * 一次查询：先查本地历史/收藏，命中就直接复用（0 token）；
       * 未命中才按当前模式请求 Host（名词 1 次模型调用，句子 1 次）。
       * `options.force` 由「重新生成」触发，绕过缓存。
       */
      const explain = React.useCallback(
        async (raw        , incoming       , context         , options                      ) => {
          const value = String(raw || '').trim()
          if (value === '') {
            setError(t('emptyTerm'))
            return
          }
          // 单飞：一次只允许一个请求在跑，避免手快连点造成两次计费。
          if (busyRef.current) return
          busyRef.current = true
          // 名词模式塞进长文本时自动改走一句话：名词上限 80 字，硬发只会报错。
          const nextMode       = incoming ?? (mode === 'term' && value.length > TERM_MAX_LENGTH ? 'sentence' : mode)
          if (nextMode !== mode) {
            setMode(nextMode)
            writeJson(STORAGE.mode, nextMode)
          }
          setTab('card')
          setError('')

          const contextKey = typeof context === 'string' ? context.trim() : ''
          const sessionKey = `${cacheKeyOf(nextMode, value, direction)}|${contextKey}`
          const mayReuse = options?.force !== true && forceWeb === null

          // 1) 本次会话内的记忆（含 context 维度）：连点同一个术语 chip 只算一次。
          if (mayReuse) {
            const memo = sessionCache.current.get(sessionKey)
            if (memo) {
              setResult(memo)
              setNote('reused')
              setBusy(false)
              busyRef.current = false
              return
            }
          }
          // 2) 历史/收藏：只在没有 context、且用户没显式点联网开关时复用。
          if (mayReuse && contextKey === '') {
            const cached = findCached([...history, ...favorites], nextMode, value, direction)
            if (cached) {
              setResult(cached.result)
              setNote('reused')
              setBusy(false)
              busyRef.current = false
              sessionCache.current.set(sessionKey, cached.result)
              // 命中即置顶，方便下次更快找到。
              setHistory((previous                ) => {
                const deduped = previous.filter((item) => !(item.kind === cached.kind && item.label === cached.label))
                const next = [cached, ...deduped].slice(0, Math.max(1, maxHistory))
                writeJson(STORAGE.history, next)
                return next
              })
              return
            }
          }

          setBusy(true)
          setNote('')
          try {
            let data
            if (nextMode === 'sentence') {
              data = await callHost('explain', {
                mode: 'sentence',
                text: value,
                output_lang: localeIsChinese() ? 'zh' : 'en',
              })
            } else {
              const payload      = { mode: 'term', term: value, lang: direction }
              if (forceWeb !== null) payload.with_web = forceWeb
              if (contextKey !== '') payload.context = contextKey
              data = await callHost('explain', payload)
            }
            const next = data.result             
            setResult(next)
            sessionCache.current.set(sessionKey, next)
            const label = nextMode === 'sentence' ? labelOfString(value) : (next                 ).term
            rememberHistory({ kind: nextMode, label, at: Date.now(), result: next })
          } catch (cause     ) {
            setError(`${t('error')}: ${cause && cause.message ? cause.message : String(cause)}`)
          } finally {
            busyRef.current = false
            setBusy(false)
          }
        },
        [direction, favorites, forceWeb, history, maxHistory, mode, rememberHistory, t],
      )

      /**
       * 用名词模式解释某个术语。
       *
       * 从「一句话」卡片点术语时会带上原句：同一个词在不同领域含义不同
       * （recomposition 在 Jetpack Compose 与在插件运行时里不是一回事），
       * 带上下文才能解释对话里真正的那一义。
       */
      const explainTerm = React.useCallback(
        (term        , context         ) => {
          setMode('term')
          writeJson(STORAGE.mode, 'term')
          setDraft(term)
          return explain(term, 'term', context)
        },
        [explain],
      )

      const toggleFavorite = React.useCallback((next           ) => {
        const kind       = next.kind === 'sentence' ? 'sentence' : 'term'
        const label = kind === 'sentence' ? labelOfString((next                  ).text) : (next                 ).term
        setFavorites((previous                ) => {
          const existing = previous.some((item) => item.kind === kind && item.label === label)
          const updated = existing
            ? previous.filter((item) => !(item.kind === kind && item.label === label))
            : [{ kind, label, at: Date.now(), result: next }, ...previous]
          writeJson(STORAGE.favorites, updated)
          return updated
        })
      }, [])

      const exportMarkdown = React.useCallback(() => {
        const lines           = [`# ${t('title')} · ${t('favorites')}`, '', `> ${new Date().toLocaleString()}`, '']
        for (const entry of favorites) {
          const item      = entry.result
          if (entry.kind === 'sentence') {
            lines.push(`## ${t('modeSentence')}: ${labelOfString(item.text)}`, '', `> ${item.text}`, '')
            if (item.plain_text) lines.push('```text', item.plain_text, '```', '')
            else {
              if (item.gist) lines.push(`- **${t('gistLabel')}**: ${item.gist}`)
              if (item.plain) lines.push(`- **${t('plainLabel')}**: ${item.plain}`)
              if (item.jargon && item.jargon.length) {
                lines.push(`- **${t('jargonLabel')}**: ${item.jargon.map((entry2            ) => `${entry2.term}（${entry2.plain}）`).join('；')}`)
              }
              if (item.example) lines.push(`- **${t('analogy')}**: ${item.example}`)
              lines.push('')
            }
            lines.push(`- ${t('confidence')}: ${item.confidence}`, '')
            continue
          }
          const translation = distinctTranslation(item.term, item.translation)
          lines.push(`## ${item.term}${translation ? ` · ${translation}` : ''}`, '')
          if (item.plain_text) lines.push('```text', item.plain_text, '```', '')
          else {
            lines.push(`- **${t('definition')}**: ${item.definition}`)
            if (item.usage) lines.push(`- **${t('usage')}**: ${item.usage}`)
            if (item.related_terms && item.related_terms.length) lines.push(`- **${t('related')}**: ${item.related_terms.join(' / ')}`)
            if (item.example) lines.push(`- **${t('example')}**: ${item.example}`)
            lines.push('')
          }
          lines.push(`- ${t('confidence')}: ${item.confidence}｜${item.web && item.web.verified ? t('verified') : (item.web && item.web.note) || t('offline')}`)
          if (item.web && item.web.sources && item.web.sources.length) {
            lines.push(`- ${t('sources')}:`)
            for (const source of item.web.sources) {
              const href = safeHttpUrl(source.url)
              // 导出的笔记同样不写入非 http(s) 链接，避免把 javascript: 落进 Markdown。
              const label = href !== '' ? `[${source.domain}](${href})` : source.domain
              lines.push(`  - ${label}${source.title ? ` — ${source.title}` : ''}`)
            }
          }
          lines.push('')
        }
        try {
          const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' })
          const url = URL.createObjectURL(blob)
          const anchor = document.createElement('a')
          anchor.href = url
          anchor.download = 'term-lens-favorites.md'
          anchor.rel = 'noreferrer'
          anchor.click()
          setTimeout(() => URL.revokeObjectURL(url), 2000)
        } catch (cause     ) {
          setError(String(cause && cause.message ? cause.message : cause))
        }
      }, [favorites, t])

      /** 键盘：Escape 收起面板（快捷键全局注册，见 apply）。 */
      React.useEffect(() => {
        if (!open) return undefined
        const onKeyDown = (event     ) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            store.patch({ open: false })
          }
        }
        document.addEventListener('keydown', onKeyDown, true)
        return () => document.removeEventListener('keydown', onKeyDown, true)
      }, [open])

      // ── 拖拽 ──
      const onPointerDown = (event     ) => {
        const target = event.currentTarget
        dragRef.current = { active: true, moved: false, dx: event.clientX, dy: event.clientY, pointerId: event.pointerId }
        try {
          target.setPointerCapture(event.pointerId)
        } catch {
          /* 老浏览器忽略 */
        }
      }

      const onPointerMove = (event     ) => {
        const drag = dragRef.current
        if (!drag.active) return
        const deltaX = event.clientX - drag.dx
        const deltaY = event.clientY - drag.dy
        if (!drag.moved && Math.abs(deltaX) + Math.abs(deltaY) < DRAG_THRESHOLD) return
        if (!drag.moved) {
          drag.moved = true
          setDragging(true)
          const rect = event.currentTarget.getBoundingClientRect()
          drag.baseX = rect.left
          drag.baseY = rect.top
        }
        const width = 260
        const maxX = Math.max(8, window.innerWidth - width - 8)
        const maxY = Math.max(8, window.innerHeight - 80)
        setPosition({
          x: Math.min(maxX, Math.max(8, drag.baseX + deltaX)),
          y: Math.min(maxY, Math.max(8, drag.baseY + deltaY)),
        })
      }

      const onPointerUp = () => {
        const drag = dragRef.current
        drag.active = false
        if (drag.moved) {
          setDragging(false)
          setPosition((current                                 ) => {
            if (current) writeJson(STORAGE.position, current)
            return current
          })
        } else {
          store.toggle()
        }
      }

      const corner = host && host.config && host.config.widget ? host.config.widget.position : 'bottom-right'
      const opacity = host && host.config && host.config.widget ? host.config.widget.opacity : 0.7
      const sizeKey = host && host.config && host.config.widget ? host.config.widget.size : 'medium'
      const lensSize = Number(SIZE_PX[sizeKey] || SIZE_PX.medium)
      const rootStyle      = position ? { left: `${position.x}px`, top: `${position.y}px`, right: 'auto', bottom: 'auto' } : {}
      const isFavorite = result
        ? favorites.some((item) => {
            const kind       = result.kind === 'sentence' ? 'sentence' : 'term'
            const label = kind === 'sentence' ? labelOfString((result                  ).text) : (result                 ).term
            return item.kind === kind && item.label === label
          })
        : false

      return h(
        'div',
        {
          className: 'tl-root',
          'data-corner': position ? 'bottom-right' : corner,
          style: rootStyle,
        },
        open
          ? h(
              'div',
              { className: 'tl-card', role: 'dialog', 'aria-label': t('title') },
              h(
                'div',
                { className: 'tl-head' },
                h('span', { className: 'tl-head-title' }, t('title')),
                h(
                  'button',
                  {
                    className: 'tl-icon-btn',
                    type: 'button',
                    title: t('close'),
                    'aria-label': t('close'),
                    onClick: () => store.patch({ open: false }),
                  },
                  '✕',
                ),
              ),
              h(
                'div',
                { className: 'tl-form' },
                h('textarea', {
                  ref: inputRef,
                  className: 'tl-textarea',
                  rows: mode === 'sentence' ? 3 : 1,
                  value: draft,
                  placeholder: mode === 'sentence' ? t('placeholderSentence') : t('placeholder'),
                  'aria-label': mode === 'sentence' ? t('placeholderSentence') : t('placeholder'),
                  onChange: (event     ) => setDraft(event.target.value),
                  onKeyDown: (event     ) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault()
                      explain(draft)
                    }
                  },
                }),
                h('button', { className: 'tl-submit', type: 'button', disabled: busy, onClick: () => explain(draft) }, busy ? t('loading') : mode === 'sentence' ? t('plainAction') : t('explain')),
              ),
              h(
                'div',
                { className: 'tl-form' },
                h(
                  'button',
                  {
                    className: 'tl-chip',
                    type: 'button',
                    title: t('modeTerm'),
                    'data-on': mode === 'term' ? '1' : '0',
                    onClick: () => {
                      setMode('term')
                      writeJson(STORAGE.mode, 'term')
                    },
                  },
                  `🔎 ${t('modeTerm')}`,
                ),
                h(
                  'button',
                  {
                    className: 'tl-chip',
                    type: 'button',
                    title: t('modeSentence'),
                    'data-on': mode === 'sentence' ? '1' : '0',
                    onClick: () => {
                      setMode('sentence')
                      writeJson(STORAGE.mode, 'sentence')
                    },
                  },
                  `💬 ${t('modeSentence')}`,
                ),
                mode === 'term'
                  ? h(
                      'button',
                      {
                        className: 'tl-chip',
                        type: 'button',
                        title: t('translation'),
                        'data-on': direction === 'zh-en' ? '1' : '0',
                        onClick: () => {
                          const next = direction === 'zh-en' ? 'en-zh' : 'zh-en'
                          setLang(next)
                          writeJson(STORAGE.lang, next)
                        },
                      },
                      direction === 'zh-en' ? '中 → 英' : '英 → 中',
                    )
                  : null,
                mode === 'term'
                  ? h(
                      'button',
                      {
                        className: 'tl-chip',
                        type: 'button',
                        title: t('webSearch'),
                        'data-on': forceWeb === null ? (host && host.config.webVerify.mode !== 'off' ? '1' : '0') : forceWeb ? '1' : '0',
                        onClick: () => setForceWeb(forceWeb === null ? true : forceWeb === true ? false : null),
                      },
                      t('webSearch'),
                    )
                  : null,
                selection
                  ? h(
                      'button',
                      { className: 'tl-select-chip', type: 'button', title: selection, onClick: () => explain(selection) },
                      t('fromSelection', { term: labelOfString(selection) }),
                    )
                  : null,
              ),
              h(
                'div',
                { className: 'tl-body' },
                error ? h('div', { className: 'tl-error' }, error) : null,
                busy && !result ? h('div', { className: 'tl-loading' }, h('span', { className: 'tl-dot' }), t('loading')) : null,
                note === 'reused' && result && tab === 'card'
                  ? h(
                      'div',
                      { className: 'tl-note' },
                      h('span', null, t('reused')),
                      h(
                        'button',
                        {
                          className: 'tl-note-chip',
                          type: 'button',
                          onClick: () => explain(draft, undefined, undefined, { force: true }),
                        },
                        t('regenerate'),
                      ),
                    )
                  : null,
                tab === 'card'
                  ? result
                    ? result.kind === 'sentence'
                      ? h(SentenceCard, { result, t, onTerm: explainTerm, onFavorite: toggleFavorite, favorited: isFavorite })
                      : h(ResultCard, { result, t, onTerm: explainTerm, onFavorite: toggleFavorite, favorited: isFavorite })
                    : busy
                      ? null
                      : h('div', { className: 'tl-empty' }, mode === 'sentence' ? t('subtitleSentence') : t('subtitle'))
                  : favorites.length === 0
                    ? h('div', { className: 'tl-empty' }, t('emptyFavorites'))
                    : h(
                        'div',
                        null,
                        ...favorites.map((entry) =>
                          h(
                            'div',
                            { key: `${entry.kind}-${entry.label}`, className: 'tl-section' },
                            entry.kind === 'sentence'
                              ? h(SentenceCard, { result: entry.result, t, onTerm: explainTerm, onFavorite: toggleFavorite, favorited: true })
                              : h(ResultCard, { result: entry.result, t, onTerm: explainTerm, onFavorite: toggleFavorite, favorited: true }),
                          ),
                        ),
                      ),
              ),
              h(
                'div',
                { className: 'tl-foot' },
                h(
                  'div',
                  { className: 'tl-foot-row' },
                  h(
                    'div',
                    { className: 'tl-tabs' },
                    h('button', { className: 'tl-tab', type: 'button', 'data-active': tab === 'card' ? '1' : '0', onClick: () => setTab('card') }, t('history')),
                    h('button', { className: 'tl-tab', type: 'button', 'data-active': tab === 'favorites' ? '1' : '0', onClick: () => setTab('favorites') }, `${t('favorites')} ${favorites.length || ''}`.trim()),
                  ),
                  tab === 'favorites' && favorites.length
                    ? h('button', { className: 'tl-chip', type: 'button', onClick: exportMarkdown }, t('exportMd'))
                    : null,
                  tab === 'card' && history.length
                    ? h(
                        'button',
                        {
                          className: 'tl-chip',
                          type: 'button',
                          onClick: () => {
                            setHistory([])
                            removeKey(STORAGE.history)
                          },
                        },
                        t('clearHistory'),
                      )
                    : null,
                ),
                tab === 'card'
                  ? history.length === 0
                    ? h('div', { className: 'tl-empty' }, t('emptyHistory'))
                    : h(
                        'div',
                        { className: 'tl-history' },
                        ...history.map((entry) =>
                          h(
                            'button',
                            {
                              key: `${entry.kind}-${entry.label}-${entry.at}`,
                              className: 'tl-chip',
                              type: 'button',
                              title: entry.kind === 'sentence' ? (entry.result                  ).text : (entry.result                 ).definition || entry.label,
                              onClick: () => {
                                setTab('card')
                                setResult(entry.result)
                                setMode(entry.kind)
                                setDraft(entry.kind === 'sentence' ? (entry.result                  ).text : (entry.result                 ).term)
                              },
                            },
                            `${entry.kind === 'sentence' ? '💬 ' : ''}${entry.label}`,
                          ),
                        ),
                      )
                  : null,
              ),
              h(
                'div',
                { className: 'tl-hint' },
                `${t('hint')}${host && host.runtime && host.runtime.model && host.runtime.model.model ? ` · ${t('modelLabel')} ${host.runtime.model.model}${t('costHint')}` : ''}`,
              ),
            )
          : null,
        h(
          'button',
          {
            className: 'tl-lens',
            type: 'button',
            'data-dragging': dragging ? '1' : '0',
            title: `${t('title')} · Ctrl+Shift+L`,
            'aria-label': t('title'),
            'aria-expanded': open ? 'true' : 'false',
            style: { width: `${lensSize}px`, height: `${lensSize}px`, opacity: open ? 1 : opacity },
            onPointerDown,
            onPointerMove,
            onPointerUp,
            onKeyDown: (event     ) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                store.toggle()
              }
            },
          },
          lensIcon(SIZE_ICON[sizeKey] || SIZE_ICON.medium),
        ),
      )
    }

    /** apply() 里赋值的上下文，供组件闭包读取（组件本身不接 props）。 */
    let widgetCtx      = null

    return {
      inject: ['slots'],
      apply(ctx     ) {
        widgetCtx = ctx
        const locale = ctx.get('locale')

        // 词典：走 Client locale 服务；没有该服务时组件用内置词条兜底。
        if (locale && typeof locale.register === 'function') {
          ctx.effect(() => locale.register(NS, 'zh', DICT.zh), 'term-lens: locale zh')
          ctx.effect(() => locale.register(NS, 'en', DICT.en), 'term-lens: locale en')
        }

        // 样式：<style> 节点随插件卸载一起移除。
        ctx.effect(() => {
          const tag = document.createElement('style')
          tag.setAttribute('data-term-lens', 'style')
          tag.textContent = CSS
          document.head.appendChild(tag)
          return () => {
            if (tag.parentNode) tag.parentNode.removeChild(tag)
          }
        }, 'term-lens: styles')

        // 快捷键 Ctrl+Shift+L：呼出 / 收起。
        ctx.effect(() => {
          const onKeyDown = (event     ) => {
            if (event.ctrlKey && event.shiftKey && (event.key === 'L' || event.key === 'l')) {
              event.preventDefault()
              event.stopPropagation()
              store.toggle()
            }
          }
          document.addEventListener('keydown', onKeyDown, true)
          return () => document.removeEventListener('keydown', onKeyDown, true)
        }, 'term-lens: hotkey')

        // 全局划词：监听 selection，把选中的短名词交给面板（面板内的选择忽略）。
        ctx.effect(() => {
          let timer                    
          const capture = () => {
            const selection = window.getSelection ? window.getSelection() : null
            const text = selection && typeof selection.toString === 'function' ? selection.toString().replace(/\s+/g, ' ').trim() : ''
            if (text === '' || text.length > SELECTION_MAX) {
              if (store.state.selection !== '') store.patch({ selection: '' })
              return
            }
            const anchor = selection.anchorNode
            const element = anchor && (anchor.nodeType === 1 ? anchor : anchor.parentElement)
            if (element && typeof element.closest === 'function' && element.closest('.tl-root')) return
            if (store.state.selection !== text) store.patch({ selection: text })
          }
          const onMouseUp = () => {
            cancel()
            timer = setTimeout(capture, 20)
          }
          const cancel = () => {
            if (timer !== undefined) clearTimeout(timer)
            timer = undefined
          }
          document.addEventListener('mouseup', onMouseUp, true)
          document.addEventListener('selectionchange', onMouseUp, true)
          return () => {
            cancel()
            document.removeEventListener('mouseup', onMouseUp, true)
            document.removeEventListener('selectionchange', onMouseUp, true)
          }
        }, 'term-lens: selection')

        // 悬浮挂件：帧级浮层，点空白处收起由组件内的 pointerdown 处理。
        ctx.effect(() => {
          const onPointerDown = (event     ) => {
            if (!store.state.open) return
            const target = event.target
            if (target && typeof target.closest === 'function' && target.closest('.tl-root')) return
            store.patch({ open: false })
          }
          document.addEventListener('pointerdown', onPointerDown, true)
          return () => document.removeEventListener('pointerdown', onPointerDown, true)
        }, 'term-lens: outside-click')

        // 卸载时清空共享状态，反复挂载不会残留打开状态或旧订阅。
        ctx.effect(() => () => {
          store.reset()
          widgetCtx = null
        }, 'term-lens: state')

        ctx.slots.inject('shell.overlay', () =>
          ctx.slots.register(
            {
              name: 'shell.overlay',
              id: 'term-lens',
              order: 50,
              label: () => {
                const service = ctx.get('locale')
                const active = service && typeof service.getLocale === 'function' ? String(service.getLocale().active || 'zh') : 'zh'
                return active.toLowerCase().indexOf('zh') === 0 ? DICT.zh.title : DICT.en.title
              },
            },
            TermLensWidget,
          ),
        )
      },
    }
  },
})


//# sourceURL=src/client.ts