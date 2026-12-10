import { listRoutes, optimize, optimizerError } from './engine.js'

export const PANEL_ID = 'optimizer'
const MAX_SCOPES = 24
const MAX_RESULT = 7_000

function bind(path) { return { $: path } }

function view() {
  return {
    v: 2,
    type: 'stack',
    title: '提示词优化',
    children: [
      { type: 'callout', tone: 'info', text: '复用设置中已配置的渠道与模型；真实请求可能计费。提示词只在本面板处理，不写入历史。' },
      {
        type: 'form', submit: 'optimize', submitLabel: '开始优化',
        children: [
          { type: 'textField', label: '原始提示词', bind: 'data.form.prompt', multiline: true, maxLines: 8, maxLength: 12000, required: true, placeholder: '输入要优化的提示词…' },
          { type: 'segmented', label: '优化模式', bind: 'data.form.mode', options: [{ label: '基础优化', value: 'basic' }, { label: '专业优化', value: 'professional' }] },
          { type: 'select', label: '模型', bind: 'data.form.route', options: bind('data.routeOptions'), placeholder: '正在读取模型…' },
        ],
      },
      { type: 'text', tone: 'muted', text: bind('data.status') },
      { type: 'codeBlock', code: bind('data.result'), language: 'text' },
      { type: 'actions', items: bind('data.resultActions') },
    ],
  }
}

function parseRoute(value) {
  if (typeof value !== 'string' || !value.includes('|')) return { provider: undefined, model: undefined }
  const index = value.indexOf('|')
  return { provider: value.slice(0, index), model: value.slice(index + 1) }
}

export function createGoPanel(ctx) {
  const states = new Map()
  const emit = new Map()
  let disposed = false

  function stateOf(scope) {
    const key = JSON.stringify(['sessionId', 'turnId', 'messageId', 'callId'].map(k => typeof scope?.[k] === 'string' ? scope[k] : ''))
    let s = states.get(key)
    if (s) return s
    if (states.size >= MAX_SCOPES) {
      for (const [oldKey, old] of states) { if (!old.listeners.size) { states.delete(oldKey); break } }
    }
    s = { key, listeners: new Set(), busy: false, routes: [], form: { prompt: '', mode: 'basic', route: '' }, status: '', result: '', resultActions: [] }
    states.set(key, s)
    return s
  }

  function applyRoutes(s, routes) {
    s.routes = routes
    const options = []
    for (const route of routes) for (const model of route.models) options.push({ label: route.name + ' / ' + model.name, value: route.provider + '|' + model.id })
    s.routeOptions = options
    if (!options.some(o => o.value === s.form.route)) s.form.route = options[0]?.value ?? ''
    s.status = options.length ? '' : '没有已启用的渠道或模型，请先在设置 → 模型配置。'
  }

  function snapshot(s) {
    return {
      form: { ...s.form },
      routeOptions: s.routeOptions ?? [],
      status: s.status,
      result: s.result,
      resultActions: s.resultActions,
    }
  }

  function publish(s, patch) {
    if (patch) Object.assign(s, patch.patch ?? {})
    for (const listener of s.listeners) listener(snapshot(s))
  }

  async function refresh(s) {
    try { applyRoutes(s, await listRoutes(ctx.get('llm'))) } catch { s.status = '读取模型列表失败，请检查引擎后重试。' }
    publish(s)
  }

  const actions = {
    'refresh-routes': scope => { const s = stateOf(scope); if (s.busy) return { toast: '优化进行中，请稍候。' }; refresh(s); return {} },
    optimize: async (scope, event) => {
      const s = stateOf(scope)
      if (s.busy) return { toast: '已有一轮优化在进行。' }
      const values = event?.value?.values ?? {}
      const prompt = typeof values['data.form.prompt'] === 'string' ? values['data.form.prompt'] : s.form.prompt
      const mode = typeof values['data.form.mode'] === 'string' ? values['data.form.mode'] : s.form.mode
      const routeValue = typeof values['data.form.route'] === 'string' ? values['data.form.route'] : s.form.route
      s.form = { prompt, mode, route: routeValue }
      if (!prompt.trim()) return { toast: '请先输入提示词。' }
      s.busy = true
      s.status = '正在优化，请稍候…'
      publish(s)
      try {
        const result = await optimize(ctx.get('llm'), { prompt, mode, ...parseRoute(routeValue), signal: new AbortController().signal })
        s.result = result.optimized.slice(0, MAX_RESULT)
        s.status = (result.truncated ? '输出达到长度上限，已截断。' : '优化完成。') + ` · ${result.providerName} / ${result.modelName} · ${(result.elapsedMs / 1000).toFixed(1)}s`
      } catch (error) {
        s.status = error?.code ? `未完成（${error.code}）：${error.message}` : '优化未完成，请重试。'
      } finally {
        s.busy = false
        publish(s)
      }
      return {}
    },
  }

  ctx.dshGo.panel(PANEL_ID, {
    view,
    data(scope, listener) {
      const s = stateOf(scope)
      s.listeners.add(listener)
      listener(snapshot(s))
      if (!s.routes.length) refresh(s)
      return () => {
        s.listeners.delete(listener)
        if (!s.listeners.size) s.busy && (s.busy = false)
      }
    },
    actions,
  })

  ctx.effect(() => () => { disposed = true; for (const s of states.values()) s.listeners.clear(); states.clear() })
  return { disposed: () => disposed }
}
