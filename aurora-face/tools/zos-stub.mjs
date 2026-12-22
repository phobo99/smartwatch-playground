// Runs watchface/index.js in Node with fake Zepp modules and records its widgets.
// Used by the tests, the mockups (tools/samples.mjs) and the asset checks.
import { registerHooks } from 'node:module'

const z = globalThis.auroraFace = { widgets: [], chosen: {}, broken: [], launched: [], date: [22, 12, 2026] }
const names = new Proxy({}, { get: (_, key) => key })
z.modules = {
  '@zos/ui': {
    widget: names, prop: names, align: names, show_level: names, data_type: names, system_status: names,
    createWidget(kind, options) {
      if (z.broken.includes(kind)) throw new Error(`${kind} not supported`)
      const w = { kind, ...options }
      w.setProperty = (key, value) => { w[key] = value }
      w.getProperty = () => z.chosen[options.edit_id] ?? options.default_type
      z.widgets.push(w)
      return w
    },
  },
  '@zos/router': { launchApp: (o) => z.launched.push(o) },
  '@zos/utils': { px: (n) => n },
  '@zos/sensor': {
    Time: class {
      getDate() { return z.date[0] }
      getMonth() { return z.date[1] }
      getFullYear() { return z.date[2] }
      onPerDay() {}
    },
  },
}

registerHooks({
  resolve: (id, ctx, next) => (z.modules[id]
    ? { url: `stub:${id}`, shortCircuit: true }
    : next(/^\.\.\/utils\/\w+$/.test(id) ? `${id}.js` : id, ctx)),
  load: (url, ctx, next) => (url.startsWith('stub:') ? {
    format: 'module', shortCircuit: true,
    source: Object.keys(z.modules[url.slice(5)])
      .map((k) => `export const ${k} = globalThis.auroraFace.modules['${url.slice(5)}'].${k}`).join('\n'),
  } : next(url, ctx)),
})
globalThis.WatchFace = (o) => { z.face = o }
await import('../watchface/index.js')

// Builds the face. chosen: { editId: option id }, broken: widget kinds that throw.
export function build({ chosen = {}, broken = [], date = [22, 12, 2026] } = {}) {
  Object.assign(z, { widgets: [], chosen, broken, launched: [], date })
  z.face.build()
  return z.widgets
}
export const launched = () => z.launched
