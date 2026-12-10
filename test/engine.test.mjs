import test from 'node:test'
import assert from 'node:assert/strict'
import { optimize, listRoutes, promptFor, MAX_PROMPT_CHARS } from '../lib/engine.js'

function fakeLlm({ providers = [{ id: 'p1', name: 'P1' }], models = { p1: [{ id: 'm1', name: 'M1' }] }, chunks } = {}) {
  const calls = []
  return {
    calls,
    listProviders: () => providers,
    listModels: async id => models[id] ?? [],
    async prepareCall(args, signal, transform) {
      calls.push({ args, config: transform ? transform({ api: 'test', model: args.model }) : { model: args.model } })
      return {
        config: { model: args.model },
        stream: async function* (options) {
          calls.push({ options })
          for (const chunk of chunks ?? [{ type: 'text-delta', index: 0, text: 'optimized' }, { type: 'finish', reason: 'stop' }]) {
            if (signal?.aborted) throw new Error('aborted')
            yield chunk
          }
        },
      }
    },
  }
}

test('listRoutes exposes providers and their models', async () => {
  const llm = fakeLlm({ providers: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], models: { a: [{ id: 'x' }], b: [{ id: 'y', name: 'Y' }] } })
  const routes = await listRoutes(llm)
  assert.deepEqual(routes.map(r => r.provider), ['a', 'b'])
  assert.deepEqual(routes[1].models, [{ id: 'y', name: 'Y' }])
})

test('optimize sends the selected route and both prompt layers', async () => {
  const llm = fakeLlm()
  const result = await optimize(llm, { prompt: '写个总结', mode: 'professional', provider: 'p1', model: 'm1' })
  assert.equal(result.optimized, 'optimized')
  assert.equal(result.provider, 'p1')
  assert.equal(result.truncated, false)
  const options = llm.calls.find(c => c.options).options
  assert.match(options.system, /用户提示词精准描述专家/)
  assert.match(options.messages[0].content[0].text, /写个总结/)
  assert.equal(options.model, 'm1')
})

test('optimize falls back to the first route', async () => {
  const llm = fakeLlm()
  const result = await optimize(llm, { prompt: 'x' })
  assert.equal(result.model, 'm1')
  assert.match(llm.calls.find(c => c.options).options.system, /基础优化/)
})

test('block-end replaces accumulated deltas and max-tokens marks truncation', async () => {
  const llm = fakeLlm({ chunks: [
    { type: 'text-delta', index: 0, text: 'par' },
    { type: 'block-end', index: 0, block: { type: 'text', text: 'partial answer' } },
    { type: 'finish', reason: 'max-tokens' },
  ] })
  const result = await optimize(llm, { prompt: 'x' })
  assert.equal(result.optimized, 'partial answer')
  assert.equal(result.truncated, true)
})

test('optimize rejects empty, oversized and unknown inputs', async () => {
  const llm = fakeLlm()
  await assert.rejects(() => optimize(llm, { prompt: '   ' }), error => error.code === 'EMPTY_PROMPT')
  await assert.rejects(() => optimize(llm, { prompt: 'x'.repeat(MAX_PROMPT_CHARS + 1) }), error => error.code === 'PROMPT_TOO_LARGE')
  await assert.rejects(() => optimize(llm, { prompt: 'x', mode: 'other' }), error => error.code === 'INVALID_MODE')
  await assert.rejects(() => optimize(llm, { prompt: 'x', provider: 'p1' }), error => error.code === 'INVALID_ROUTE')
})

test('promptFor keeps JSON-escaped user text and the mode template', () => {
  const basic = promptFor('basic', 'a "quoted" line')
  assert.match(basic.user, /originalPrompt/)
  assert.ok(basic.user.includes('a \\"quoted\\" line'))
  assert.notEqual(promptFor('professional', 'x').system, basic.system)
})

test('normalizeOutput unwraps JSON envelopes and code fences', async () => {
  const { normalizeOutput } = await import('../lib/engine.js')
  assert.equal(normalizeOutput('  plain text  '), 'plain text')
  assert.equal(normalizeOutput('```text\n优化后的提示词\n```'), '优化后的提示词')
  assert.equal(normalizeOutput('{"optimizedPrompt":"提取出来的提示词"}'), '提取出来的提示词')
  assert.equal(normalizeOutput('{"other":1}'), '{"other":1}')
})
