import { listRoutes, optimize, optimizerError, MODES, MAX_PROMPT_CHARS } from './engine.js'

export const PREFIX = 'dsh-prompt-optimizer/'
export const ROUTE_PATH = '/api/' + PREFIX + 'invoke'
export const MAX_BODY = 64 * 1024
export const inject = ['llm', 'connection', 'tools']

function readArgs(args) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw optimizerError('INVALID_REQUEST', '请求格式无效。')
  const action = args.action
  if (action !== 'routes' && action !== 'optimize') throw optimizerError('INVALID_ACTION', '未知操作。')
  if (action === 'routes') return { action }
  const prompt = typeof args.prompt === 'string' ? args.prompt : ''
  if (!prompt.trim()) throw optimizerError('EMPTY_PROMPT', '提示词不能为空。')
  if (prompt.length > MAX_PROMPT_CHARS) throw optimizerError('PROMPT_TOO_LARGE', `提示词过长，最多 ${MAX_PROMPT_CHARS} 字。`)
  const mode = args.mode === undefined ? 'basic' : args.mode
  if (!MODES.includes(mode)) throw optimizerError('INVALID_MODE', '未知的优化模式。')
  const provider = args.provider === undefined ? undefined : String(args.provider)
  const model = args.model === undefined ? undefined : String(args.model)
  return { action, prompt, mode, provider, model }
}

export function createController(ctx) {
  return {
    async dispatch(args, signal) {
      const input = readArgs(args)
      if (input.action === 'routes') return { routes: await listRoutes(ctx.get('llm')) }
      const result = await optimize(ctx.get('llm'), { ...input, signal })
      return result
    },
  }
}

function failure(error) {
  return { ok: false, error: { code: typeof error?.code === 'string' ? error.code : 'FAILED', message: typeof error?.message === 'string' ? error.message.slice(0, 500) : '操作未完成。' } }
}

export function apply(ctx) {
  const controller = createController(ctx)
  const json = body => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json; charset=utf-8' } })

  ctx.effect(() => ctx.connection.fetch.register({
    path: ROUTE_PATH, methods: ['POST'], requestBody: 'buffered',
    async fetch(request) {
      if (request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') return new Response('JSON required', { status: 415 })
      const text = await request.text()
      if (text.length > MAX_BODY) return new Response('Too large', { status: 413 })
      let message
      try { message = JSON.parse(text) } catch { return new Response('Invalid JSON', { status: 400 }) }
      if (!message || message.type !== 'client-request' || typeof message.rpcId !== 'string' || !message.rpcId || message.rpcId.length > 200 || message.method !== PREFIX + 'invoke' || !message.payload || typeof message.payload !== 'object' || Array.isArray(message.payload) || typeof message.payload.action !== 'string') {
        return new Response('Invalid request', { status: 400 })
      }
      let result
      try { result = { ok: true, value: await controller.dispatch(message.payload, request.signal) } }
      catch (error) { result = failure(error) }
      return json({ type: 'server-response', rpcId: message.rpcId, result })
    },
  }))

  ctx.effect(() => ctx.tools.register({
    name: 'prompt_optimizer',
    description: '用当前已配置的模型优化提示词（复用设置中的渠道，不保存内容）。action=routes 列出可用渠道与模型；action=optimize 返回优化后的提示词。mode: basic 基础优化 / professional 专业精准化。',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['routes', 'optimize'], description: 'routes 只读列出渠道；optimize 执行一次优化（可能计费）。' },
        prompt: { type: 'string', description: 'optimize 必填，待优化的原始提示词，最多 12000 字。' },
        mode: { type: 'string', enum: ['basic', 'professional'], description: '默认 basic。' },
        provider: { type: 'string', description: '可用 action=routes 获取；省略时使用第一个可用渠道。' },
        model: { type: 'string', description: '与 provider 同时提供。' },
      },
      required: ['action'],
      additionalProperties: false,
    },
    output: { schema: { type: 'object', additionalProperties: true }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }] },
    isConcurrencySafe: args => args?.action === 'routes',
    execute: (args, exec) => controller.dispatch(args, exec.signal),
  }))
}
