// Minimal Zepp runtime for node: resolves @zos/* to recording stubs.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'

const ASSETS = new URL('../assets/390x450-amazfit-bip-6/', import.meta.url)
export const zepp = {}
// What the fake watch measures. A function value throws, like a missing sensor.
export function reset() {
  Object.assign(zepp, {
    widgets: [], disk: {}, pushed: null, swiper: null,
    sensor: { steps: 3600, goal: 8000, sleep: 420, stand: 5, standGoal: 12, rest: 61 },
  })
}

const value = (key) => {
  const v = zepp.sensor[key]
  if (typeof v === 'function') return v()
  return v
}
const names = new Proxy({}, { get: (_, key) => key })
const modules = {
  '@zos/ui': {
    widget: names, prop: names, align: names, text_style: names,
    setStatusBarVisible() {},
    deleteWidget(w) {
      assert.ok(zepp.widgets.includes(w), 'deleted twice')
      zepp.widgets = zepp.widgets.filter((x) => x !== w)
    },
    createWidget(type, options) {
      for (const src of [options.src, options.font, options.normal_src, options.press_src]) {
        if (src) assert.ok(existsSync(new URL(src, ASSETS)), `missing asset ${src}`)
      }
      const w = { type, ...options }
      w.setProperty = (key, v) => {
        assert.equal(key, 'MORE')
        Object.assign(w, v)
      }
      zepp.widgets.push(w)
      return w
    },
  },
  '@zos/router': { push: (o) => { zepp.pushed = o } },
  '@zos/page': { SCROLL_MODE_SWIPER: 1, setScrollMode: (o) => { zepp.swiper = o.options } },
  '@zos/storage': {
    // Like the real one, an instance reads the file once and then uses its memory.
    LocalStorage: class {
      data = { ...zepp.disk }
      getItem(k, d) { return k in this.data ? this.data[k] : d }
      setItem(k, v) { this.data[k] = v; zepp.disk = { ...this.data } }
    },
  },
  '@zos/sensor': {
    Step: class { getCurrent() { return value('steps') } getTarget() { return value('goal') } },
    Sleep: class { updateInfo() {} getInfo() { return { totalTime: value('sleep'), score: 80, deepTime: 60, startTime: 0, endTime: 0 } } },
    Stand: class { getCurrent() { return value('stand') } getTarget() { return value('standGoal') } },
    HeartRate: class { getResting() { return value('rest') } },
  },
}

globalThis.zeppModules = modules
for (const kind of ['Page', 'SecondaryWidget']) {
  globalThis[kind] = (options) => { zepp[kind] = options }
}

registerHooks({
  resolve(id, context, next) {
    if (modules[id]) return { url: `zepp:${id}`, shortCircuit: true }
    // On the watch every page is its own bundle, so none share module memory.
    const found = next(id, context)
    const entry = new URL(context.parentURL || 'file:///').searchParams.get('bundle')
    return entry && found.url.startsWith('file:') ? { ...found, url: `${found.url}?bundle=${entry}` } : found
  },
  load(url, context, next) {
    if (!url.startsWith('zepp:')) return next(url, context)
    const id = url.slice(5)
    const source = Object.keys(modules[id])
      .map((key) => `export const ${key} = globalThis.zeppModules['${id}'].${key}`).join('\n')
    return { format: 'module', source, shortCircuit: true }
  },
})

export async function loadEntry(kind, file) {
  await import(`../${file}.js?bundle=${file}`)
  return zepp[kind]
}

// Draw every widget at once, so tests can look at all swipe screens right away.
globalThis.drawAtOnce = true
