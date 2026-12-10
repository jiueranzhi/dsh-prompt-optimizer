import { apply as applyDesktop } from './lib/desktop.js'
import { createGoPanel } from './lib/go.js'

export const name = 'dsh-prompt-optimizer'

export function apply(ctx) {
  ctx.inject(['dshGo', 'llm'], child => { setImmediate(() => createGoPanel(child)) })
  ctx.inject(['llm', 'connection', 'tools'], child => {
    if (!child.get('dshGo')) applyDesktop(child)
  })
}
