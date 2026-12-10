import test from 'node:test'
import assert from 'node:assert/strict'
import { createGoPanel, PANEL_ID } from '../lib/go.js'

function fakeCtx() {
  const panel = { id: null, options: null }
  const llm = {
    listProviders: () => [{ id: 'p1', name: 'P1' }],
    listModels: async () => [{ id: 'm1', name: 'M1' }],
    async prepareCall() {
      return {
        config: {},
        stream: async function* () {
          yield { type: 'text-delta', index: 0, text: 'polished' }
          yield { type: 'finish', reason: 'stop' }
        },
      }
    },
  }
  return {
    panel,
    get: name => name === 'llm' ? llm : undefined,
    effect: fn => fn(),
    dshGo: { panel: (id, options) => { panel.id = id; panel.options = options } },
  }
}

const scope = { sessionId: 's1', turnId: 't1' }

test('panel is registered with a v2 form view', () => {
  const ctx = fakeCtx()
  createGoPanel(ctx)
  assert.equal(ctx.panel.id, PANEL_ID)
  const view = ctx.panel.options.view(scope)
  assert.equal(view.v, 2)
  const form = view.children.find(child => child.type === 'form')
  assert.equal(form.submit, 'optimize')
  assert.equal(form.children.filter(child => child.type === 'textField').length, 1)
  const selects = form.children.filter(child => child.type === 'select')
  assert.deepEqual(selects.map(child => child.onChange ?? null), ['provider-change', null])
})

test('data emits a snapshot and loads route options', async () => {
  const ctx = fakeCtx()
  createGoPanel(ctx)
  const seen = []
  const cleanup = ctx.panel.options.data(scope, snapshot => seen.push(snapshot))
  await new Promise(resolve => setTimeout(resolve, 0))
  await new Promise(resolve => setTimeout(resolve, 0))
  const last = seen[seen.length - 1]
  assert.deepEqual(last.providerOptions.map(option => option.value), ['p1'])
  assert.deepEqual(last.modelOptions.map(option => option.value), ['m1'])
  assert.equal(last.form.provider, 'p1')
  assert.equal(last.form.model, 'm1')
  assert.equal(last.form.mode, 'basic')
  assert.equal(typeof cleanup, 'function')
  cleanup()
})

test('optimize action patches the panel result', async () => {
  const ctx = fakeCtx()
  createGoPanel(ctx)
  const seen = []
  ctx.panel.options.data(scope, snapshot => seen.push(snapshot))
  await new Promise(resolve => setTimeout(resolve, 0))
  await new Promise(resolve => setTimeout(resolve, 0))
  const outcome = await ctx.panel.options.actions.optimize(scope, { value: { values: { 'data.form.prompt': 'hello', 'data.form.mode': 'professional', 'data.form.provider': 'p1', 'data.form.model': 'm1' } } })
  assert.equal(outcome.pending.label, '优化中…')
  await outcome.result(new AbortController().signal)
  const last = seen[seen.length - 1]
  assert.equal(last.result, 'polished')
  assert.match(last.status, /优化完成/)
})

test('provider-change swaps the model list and keeps a valid selection', async () => {
  const ctx = fakeCtx()
  const llm = ctx.get('llm')
  llm.listProviders = () => [{ id: 'p1', name: 'P1' }, { id: 'p2', name: 'P2' }]
  llm.listModels = async id => id === 'p2' ? [{ id: 'm2a', name: 'M2A' }, { id: 'm2b', name: 'M2B' }] : [{ id: 'm1', name: 'M1' }]
  createGoPanel(ctx)
  const seen = []
  ctx.panel.options.data(scope, snapshot => seen.push(snapshot))
  await new Promise(resolve => setTimeout(resolve, 0))
  await new Promise(resolve => setTimeout(resolve, 0))
  const effects = ctx.panel.options.actions['provider-change'](scope, { value: { values: { 'data.form.provider': 'p2' } } })
  const last = seen[seen.length - 1]
  assert.deepEqual(last.modelOptions.map(option => option.value), ['m2a', 'm2b'])
  assert.equal(last.form.provider, 'p2')
  assert.equal(last.form.model, 'm2a')
  assert.equal(effects[0].type, 'patch')
  assert.equal(effects[1].type, 'refresh')
})

test('provider-change accepts the raw string and { value } payload shapes', async () => {
  for (const payload of ['p2', { value: 'p2' }, { value: { value: 'p2' } }, { values: { 'data.form.provider': 'p2' } }, { value: { values: { 'data.form.provider': 'p2' } } }]) {
    const ctx = fakeCtx()
    const llm = ctx.get('llm')
    llm.listProviders = () => [{ id: 'p1', name: 'P1' }, { id: 'p2', name: 'P2' }]
    llm.listModels = async id => id === 'p2' ? [{ id: 'm2', name: 'M2' }] : [{ id: 'm1', name: 'M1' }]
    createGoPanel(ctx)
    const seen = []
    ctx.panel.options.data(scope, snapshot => seen.push(snapshot))
    await new Promise(resolve => setTimeout(resolve, 0))
    await new Promise(resolve => setTimeout(resolve, 0))
    ctx.panel.options.actions['provider-change'](scope, { value: payload })
    const last = seen[seen.length - 1]
    assert.equal(last.form.provider, 'p2', JSON.stringify(payload))
    assert.deepEqual(last.modelOptions.map(option => option.value), ['m2'])
    assert.equal(last.form.model, 'm2')
  }
})

test('view binds both selects to the data snapshot', async () => {
  const ctx = fakeCtx()
  createGoPanel(ctx)
  const form = ctx.panel.options.view(scope).children.find(child => child.type === 'form')
  const selects = form.children.filter(child => child.type === 'select')
  assert.deepEqual(selects.map(child => child.options.$), ['data.providerOptions', 'data.modelOptions'])
  assert.equal(selects[0].onChange, 'provider-change')
  assert.equal(selects[0].bind, 'data.form.provider')
  assert.equal(selects[1].bind, 'data.form.model')
})

test('optimize action refuses an empty prompt without calling the model', async () => {
  const ctx = fakeCtx()
  createGoPanel(ctx)
  const seen = []
  ctx.panel.options.data(scope, snapshot => seen.push(snapshot))
  const outcome = await ctx.panel.options.actions.optimize(scope, { value: { values: { 'data.form.prompt': '  ' } } })
  assert.equal(outcome.toast, '请先输入提示词。')
  assert.equal(seen[seen.length - 1].result, '')
})
