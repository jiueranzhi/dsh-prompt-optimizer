import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, ROUTE_PATH } from '../lib/desktop.js'

function fakeCtx(chunks) {
  const fetches = [], registered = []
  const llm = {
    listProviders: () => [{ id: 'p1', name: 'P1' }],
    listModels: async () => [{ id: 'm1', name: 'M1' }],
    async prepareCall() {
      return {
        config: {},
        stream: async function* () {
          for (const chunk of chunks ?? [{ type: 'text-delta', index: 0, text: 'ok' }, { type: 'finish', reason: 'stop' }]) yield chunk
        },
      }
    },
  }
  return {
    fetches, registered,
    get: name => name === 'llm' ? llm : undefined,
    effect: fn => fn(),
    connection: { fetch: { register: route => { fetches.push(route); return { dispose() {} } } } },
    tools: { register: tool => { registered.push(tool); return { dispose() {} } } },
  }
}

function body(payload, method = 'dsh-prompt-optimizer/invoke') {
  return JSON.stringify({ type: 'client-request', rpcId: 'r1', method, payload })
}

test('apply registers one POST route and the prompt_optimizer tool', () => {
  const ctx = fakeCtx()
  apply(ctx)
  assert.equal(ctx.fetches.length, 1)
  assert.equal(ctx.fetches[0].path, ROUTE_PATH)
  assert.deepEqual(ctx.fetches[0].methods, ['POST'])
  assert.equal(ctx.registered.length, 1)
  assert.equal(ctx.registered[0].name, 'prompt_optimizer')
  assert.equal(ctx.registered[0].parameters.properties.action.enum.includes('optimize'), true)
})

test('route rejects non-JSON, malformed and wrong-method requests', async () => {
  const ctx = fakeCtx()
  apply(ctx)
  const route = ctx.fetches[0]
  const plain = await route.fetch(new Request('http://x', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' }))
  assert.equal(plain.status, 415)
  const bad = await route.fetch(new Request('http://x', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' }))
  assert.equal(bad.status, 400)
  const wrong = await route.fetch(new Request('http://x', { method: 'POST', headers: { 'content-type': 'application/json' }, body: body({ action: 'routes' }, 'other/invoke') }))
  assert.equal(wrong.status, 400)
})

test('route returns a server-response envelope for routes and optimize', async () => {
  const ctx = fakeCtx()
  apply(ctx)
  const route = ctx.fetches[0]
  const call = async payload => {
    const response = await route.fetch(new Request('http://x', { method: 'POST', headers: { 'content-type': 'application/json' }, body: body(payload) }))
    assert.equal(response.status, 200)
    return response.json()
  }
  const routes = await call({ action: 'routes' })
  assert.equal(routes.type, 'server-response')
  assert.equal(routes.rpcId, 'r1')
  assert.equal(routes.result.ok, true)
  assert.equal(routes.result.value.routes[0].provider, 'p1')
  const optimized = await call({ action: 'optimize', prompt: 'hello', mode: 'professional', provider: 'p1', model: 'm1' })
  assert.equal(optimized.result.ok, true)
  assert.equal(optimized.result.value.optimized, 'ok')
})

test('route reports a typed failure without throwing', async () => {
  const ctx = fakeCtx([{ type: 'finish', reason: 'stop' }])
  apply(ctx)
  const response = await ctx.fetches[0].fetch(new Request('http://x', { method: 'POST', headers: { 'content-type': 'application/json' }, body: body({ action: 'optimize', prompt: 'hi' }) }))
  const payload = await response.json()
  assert.equal(payload.result.ok, false)
  assert.equal(payload.result.error.code, 'EMPTY_RESPONSE')
})

test('tool executes the same controller', async () => {
  const ctx = fakeCtx()
  apply(ctx)
  const value = await ctx.registered[0].execute({ action: 'optimize', prompt: 'hi' }, { signal: new AbortController().signal })
  assert.equal(value.optimized, 'ok')
})
