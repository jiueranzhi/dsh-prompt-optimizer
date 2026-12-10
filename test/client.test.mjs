import test from 'node:test'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const React = {
  createElement: (...args) => ({ type: args[0] }),
  useState: value => [value, () => {}],
  useRef: value => ({ current: value }),
  useEffect: () => {},
  useMemo: fn => fn(),
  useCallback: fn => fn,
  useSyncExternalStore: () => ({}),
  useId: () => 'id',
}

test('client bundle loads and registers both settings slots', async () => {
  let loaded
  globalThis.window = { __ModuleLoader__: { load: options => { loaded = options } } }
  await import(pathToFileURL(resolve('client.js')).href + '?test=' + Date.now())
  assert.equal(loaded.id, 'dsh-prompt-optimizer')
  const registered = []
  const ctx = {
    effect: fn => fn(),
    locale: {
      register: (ns, dictionaries) => { assert.equal(ns, 'dsh-prompt-optimizer'); assert.ok(dictionaries.zh.title && dictionaries.en.title) },
      bind: () => key => 't:' + key,
      subscribe: () => () => {},
      getSnapshot: () => ({}),
    },
    connection: { rpc: { call: async () => ({ ok: true, value: { routes: [] } }) } },
    slots: {
      inject: (name, fn) => fn(),
      register: (spec, component) => { registered.push({ spec, component }); return () => {} },
    },
  }
  const plugin = loaded.factory(spec => spec === 'react' ? React : {})
  assert.deepEqual(plugin.inject, ['slots', 'locale', 'connection'])
  plugin.apply(ctx)
  assert.deepEqual(registered.map(entry => entry.spec.name), ['settings.section', 'settings.section.icon'])
  assert.equal(registered[0].spec.label(), 't:title')
  assert.equal(registered[0].spec.locale, 'dsh-prompt-optimizer')
  assert.equal(typeof registered[0].component, 'function')
  delete globalThis.window
})
