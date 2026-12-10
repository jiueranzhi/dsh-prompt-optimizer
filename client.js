window.__ModuleLoader__.load({
  id: 'dsh-prompt-optimizer',
  factory(require) {
    const React = require('react'), h = React.createElement
    const NS = 'dsh-prompt-optimizer'
    const MAX_PROMPT = 12000
    const zh = { title:'提示词优化', intro:'用当前已配置的模型改写提示词：消除模糊表达、补齐关键信息、保留原始意图。', promptLabel:'原始提示词', promptPlaceholder:'粘贴或输入要优化的提示词…', modeLabel:'优化模式', basic:'基础优化', professional:'专业精准化', modelLabel:'渠道 / 模型', refresh:'刷新模型', optimize:'开始优化', optimizeWorking:'优化中…', loading:'正在读取模型…', noRoutes:'没有已启用的渠道或模型', copy:'复制结果', copied:'已复制到剪贴板。', copyFailed:'复制失败，请手动选择文本复制。', clear:'清空结果', resultLabel:'优化结果', privacy:'提示词只在本页处理，不写入对话历史；点击优化会向所选模型发起一次真实请求，可能计费。', attribution:'优化模板移植自 linshenkx/prompt-optimizer（AGPL-3.0）。', emptyPrompt:'请先输入提示词。', failed:'操作未完成，请重试。', truncated:'输出达到长度上限，结果可能不完整。', chars:'字', routesFailed:'读取模型列表失败，请检查引擎后刷新。' }
    const en = { title:'Prompt optimizer', intro:'Rewrite a prompt with your configured model: remove ambiguity, add missing context, keep the original intent.', promptLabel:'Original prompt', promptPlaceholder:'Paste or type the prompt to optimize…', modeLabel:'Mode', basic:'Basic', professional:'Professional', modelLabel:'Provider / model', refresh:'Refresh models', optimize:'Optimize', optimizeWorking:'Optimizing…', loading:'Loading models…', noRoutes:'No enabled provider or model', copy:'Copy result', copied:'Copied to clipboard.', copyFailed:'Copy failed. Select the text and copy manually.', clear:'Clear result', resultLabel:'Optimized prompt', privacy:'The prompt stays on this page and is not written to chat history. Optimizing sends one real request to the selected model and may be billed.', attribution:'Templates ported from linshenkx/prompt-optimizer (AGPL-3.0).', emptyPrompt:'Enter a prompt first.', failed:'The operation did not complete. Try again.', truncated:'Output hit the length limit and may be incomplete.', chars:'chars', routesFailed:'Could not read the model list. Check the engine and refresh.' }
    const css = '.dpo-root{font:inherit;font-size:13px;line-height:1.5;color:var(--dsw-alias-label-primary);min-width:0;display:grid;gap:10px}.dpo-root *{box-sizing:border-box}.dpo-root h3{font-size:15px;font-weight:600;margin:0}.dpo-root p{margin:0}.dpo-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}.dpo-muted{font-size:12px;color:var(--dsw-alias-label-secondary)}.dpo-row{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end}.dpo-grow{flex:1;min-width:180px}.dpo-field{display:grid;gap:6px;font-size:12px;color:var(--dsw-alias-label-secondary)}.dpo-root textarea,.dpo-root select,.dpo-root button{font:inherit;color:inherit;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:7px;padding:7px 10px;min-height:32px}.dpo-root textarea{width:100%;resize:vertical;line-height:1.55;color:var(--dsw-alias-label-primary)}.dpo-root button{cursor:pointer}.dpo-root button:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}.dpo-root button:disabled{opacity:.5;cursor:default}.dpo-root .dpo-primary{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}.dpo-root :is(button,textarea,select):focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}.dpo-error{color:var(--dsw-alias-state-error-primary);overflow-wrap:anywhere}.dpo-notice{color:var(--dsw-alias-state-success-primary);overflow-wrap:anywhere}'
    return {
      inject:['slots','locale','connection'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }))
        const t = ctx.locale.bind(NS)
        async function invoke(payload, signal) {
          const result = await ctx.connection.rpc.call('/api', 'dsh-prompt-optimizer/invoke', payload, signal)
          if (!result || !result.ok) throw Object.assign(new Error((result && result.error && result.error.message) || t('failed')), { code: result && result.error && result.error.code })
          return result.value
        }
        function App() {
          React.useSyncExternalStore(fn => ctx.locale.subscribe(fn), () => ctx.locale.getSnapshot())
          const [prompt, setPrompt] = React.useState('')
          const [mode, setMode] = React.useState('basic')
          const [routes, setRoutes] = React.useState([])
          const [route, setRoute] = React.useState('')
          const [result, setResult] = React.useState(null)
          const [loading, setLoading] = React.useState(true)
          const [busy, setBusy] = React.useState(false)
          const [error, setError] = React.useState('')
          const [notice, setNotice] = React.useState('')
          const mounted = React.useRef(true), controller = React.useRef(null)
          React.useEffect(() => () => { mounted.current = false; if (controller.current) controller.current.abort() }, [])
          const options = React.useMemo(() => {
            const out = []
            for (const item of routes) for (const model of item.models || []) out.push({ value: item.provider + '|' + model.id, label: item.name + ' / ' + model.name })
            return out
          }, [routes])
          const load = React.useCallback(async () => {
            if (controller.current) controller.current.abort()
            const abort = controller.current = new AbortController()
            setLoading(true); setError('')
            try {
              const value = await invoke({ action: 'routes' }, abort.signal)
              if (!mounted.current || abort.signal.aborted) return
              const next = Array.isArray(value && value.routes) ? value.routes : []
              setRoutes(next)
              const all = []
              for (const item of next) for (const model of item.models || []) all.push(item.provider + '|' + model.id)
              setRoute(prev => all.indexOf(prev) >= 0 ? prev : (all[0] || ''))
              if (!all.length) setNotice(t('noRoutes'))
            } catch (e) {
              if (mounted.current && !abort.signal.aborted) setError(e.message || t('routesFailed'))
            } finally {
              if (mounted.current && !abort.signal.aborted) setLoading(false)
            }
          }, [])
          React.useEffect(() => { void load() }, [load])
          async function run() {
            if (busy || loading) return
            const text = prompt.trim()
            if (!text) { setError(t('emptyPrompt')); return }
            const parts = route ? route.split('|') : []
            const abort = controller.current = new AbortController()
            setBusy(true); setError(''); setNotice(''); setResult(null)
            try {
              const value = await invoke(Object.assign({ action: 'optimize', prompt: text, mode }, parts.length === 2 ? { provider: parts[0], model: parts.slice(1).join('|') } : {}), abort.signal)
              if (!mounted.current || abort.signal.aborted) return
              setResult(value)
              if (value && value.truncated) setNotice(t('truncated'))
            } catch (e) {
              if (mounted.current && !abort.signal.aborted) setError(e.message || t('failed'))
            } finally {
              if (mounted.current) setBusy(false)
            }
          }
          async function copy() {
            if (!result || !result.optimized) return
            try { await navigator.clipboard.writeText(result.optimized); setNotice(t('copied')) }
            catch { setError(t('copyFailed')) }
          }
          return h('section', { className: 'dpo-root', 'data-prompt-optimizer': true },
            h('style', null, css),
            h('div', { className: 'dpo-head' },
              h('div', null, h('h3', null, t('title')), h('p', { className: 'dpo-muted' }, t('intro'))),
              h('button', { type: 'button', onClick: () => void load(), disabled: busy || loading }, t('refresh'))),
            h('label', { className: 'dpo-field' }, h('span', null, t('promptLabel') + ' · ' + prompt.length + '/' + MAX_PROMPT),
              h('textarea', { rows: 7, value: prompt, maxLength: MAX_PROMPT, placeholder: t('promptPlaceholder'), disabled: busy, onChange: e => setPrompt(e.target.value) })),
            h('div', { className: 'dpo-row' },
              h('label', { className: 'dpo-field dpo-grow' }, h('span', null, t('modeLabel')),
                h('select', { value: mode, disabled: busy, onChange: e => setMode(e.target.value) },
                  h('option', { value: 'basic' }, t('basic')), h('option', { value: 'professional' }, t('professional')))),
              h('label', { className: 'dpo-field dpo-grow' }, h('span', null, t('modelLabel')),
                h('select', { value: route, disabled: busy || loading || !options.length, onChange: e => setRoute(e.target.value) },
                  options.length ? options.map(o => h('option', { key: o.value, value: o.value }, o.label)) : h('option', { value: '' }, loading ? t('loading') : t('noRoutes'))))),
            h('div', { className: 'dpo-row' },
              h('button', { type: 'button', className: 'dpo-primary', disabled: busy || loading || !prompt.trim(), onClick: () => void run() }, busy ? t('optimizeWorking') : t('optimize')),
              result && h('button', { type: 'button', disabled: busy, onClick: () => void copy() }, t('copy')),
              result && h('button', { type: 'button', disabled: busy, onClick: () => { setResult(null); setNotice(''); setError('') } }, t('clear'))),
            error && h('p', { className: 'dpo-error', role: 'alert' }, error),
            notice && h('p', { className: 'dpo-notice', role: 'status' }, notice),
            result && h('label', { className: 'dpo-field' },
              h('span', null, t('resultLabel') + ' · ' + result.providerName + ' / ' + result.modelName + ' · ' + (result.elapsedMs / 1000).toFixed(1) + 's'),
              h('textarea', { rows: 10, readOnly: true, value: result.optimized, onFocus: e => e.target.select() })),
            h('p', { className: 'dpo-muted' }, t('privacy')),
            h('p', { className: 'dpo-muted' }, t('attribution')))
        }
        ctx.slots.inject('settings.section', () => ctx.slots.register({ name: 'settings.section', id: 'dsh-prompt-optimizer', order: 15, label: () => t('title'), locale: NS }, App))
        ctx.slots.inject('settings.section.icon', () => ctx.slots.register({ name: 'settings.section.icon', id: 'dsh-prompt-optimizer' }, () => h('svg', { width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, 'aria-hidden': true }, h('path', { d: 'M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Zm7 12l1 2.5 2.5 1-2.5 1L19 22l-1-2.5-2.5-1 2.5-1L19 15Z' }))))
      },
    }
  },
})
