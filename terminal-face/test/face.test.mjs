// Runs the real watch face against stubbed Zepp modules.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { STATS, THEMES } from '../utils/layout.js'

const z = globalThis.zface = {}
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
      getDate() { return 21 }
      getMonth() { return 12 }
      getFullYear() { return 2026 }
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
      .map((k) => `export const ${k} = globalThis.zface.modules['${url.slice(5)}'].${k}`).join('\n'),
  } : next(url, ctx)),
})
globalThis.WatchFace = (o) => { z.face = o }
await import('../watchface/index.js')

function build(chosen = {}, broken = []) {
  Object.assign(z, { widgets: [], chosen, broken, launched: [] })
  z.face.build()
}
const of = (kind) => z.widgets.filter((w) => w.kind === kind)
const assets = new URL('../assets/390x450-amazfit-bip-6/', import.meta.url)

test('every theme and every stat uses images that exist', () => {
  for (const theme of THEMES) {
    for (let i = 0; i < STATS.length; i += 3) {
      const pick = STATS.slice(i, i + 3)
      build({ 100: theme.id, 101: pick[0].id, 102: pick[1].id, 103: pick[2].id })
      const files = new Set()
      JSON.stringify(z.widgets, (k, v) => {
        if (typeof v === 'string' && v.endsWith('.png')) files.add(v)
        return v
      })
      for (const f of files) assert.ok(existsSync(new URL(f, assets)), f)
      assert.ok(files.has(`${theme.name}/big/0.png`))
      assert.deepEqual(of('TEXT_IMG').map((w) => w.type), pick.map((s) => s.data))
    }
  }
})

test('unknown saved choices fall back to the defaults; the lunar date is right', () => {
  build({ 100: 1, 101: 2 })
  assert.ok(of('IMG_TIME')[0].hour_array[0].startsWith('green/'))
  assert.equal(of('TEXT_IMG')[0].type, 'HEART')
  assert.equal(z.widgets.filter((w) => w.SRC).map((w) => w.SRC.at(-5)).join(''), '1311')
})

test('the clock survives when every extra is unsupported', () => {
  build({}, ['WATCHFACE_EDIT_GROUP', 'TEXT_IMG', 'IMG_LEVEL', 'IMG_CLICK', 'IMG_STATUS', 'BUTTON'])
  assert.equal(of('IMG_TIME').length, 2)
  assert.equal(of('IMG_DATE').length, 2)
})

test('shortcuts open the three other apps', () => {
  build()
  of('BUTTON').forEach((b) => b.click_func())
  assert.deepEqual(z.launched.map((l) => l.appId).sort(), [27101, 27102, 27112])
})

test('lunar days are never 0', async () => {
  const { solarToLunar } = await import('../utils/lunar.js')
  for (const [d, m, y] of [[7, 5, 2054], [9, 4, 2062]]) assert.ok(solarToLunar(d, m, y).day >= 1)
})
