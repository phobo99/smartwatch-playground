// Minimal Zepp runtime for node: resolves @zos/* to recording stubs.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'

const ASSETS = new URL('../assets/390x450-amazfit-bip-6/', import.meta.url)
export const zepp = {}
export function reset() {
  Object.assign(zepp, {
    widgets: [], disk: {}, pushed: null, backs: 0, scroll: null, buzzes: 0, sensor: null, hasSensor: true,
  })
  globalThis.getApp()._options.globalData = {}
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
      w.setProperty = (key, value) => {
        assert.equal(key, 'MORE')
        Object.assign(w, value)
      }
      zepp.widgets.push(w)
      return w
    },
  },
  '@zos/router': { push: (o) => { zepp.pushed = o }, back: () => { zepp.backs++ } },
  '@zos/page': {
    SCROLL_MODE_SWIPER: 'swiper', SCROLL_MODE_FREE: 'free',
    setScrollMode: (o) => { zepp.scroll = o },
  },
  '@zos/sensor': {
    FREQ_MODE_NORMAL: 1, VIBRATOR_SCENE_DURATION: 5,
    checkSensor: () => zepp.hasSensor,
    Vibrator: class {
      setMode(mode) { assert.equal(mode, 5) }
      start() { zepp.buzzes++ }
    },
    // zepp.sensor.shake(x, y, z) feeds one reading.
    Accelerometer: class {
      constructor() { this.value = { x: 0, y: 0, z: 981 }; zepp.sensor = this }
      onChange(f) { this.listener = f }
      offChange(f) { assert.equal(f, this.listener); this.listener = null }
      setFreqMode() {}
      start() { this.on = true }
      stop() { this.on = false }
      getCurrent() { return this.value }
      shake(x, y, z) { this.value = { x, y, z }; if (this.on && this.listener) this.listener() }
    },
  },
  '@zos/storage': {
    // Like the real one, an instance reads the file once and then uses its memory.
    LocalStorage: class {
      data = { ...zepp.disk }
      getItem(k, d) { return k in this.data ? this.data[k] : d }
      setItem(k, v) { this.data[k] = v; zepp.disk = { ...this.data } }
    },
  },
}

const app = { _options: { globalData: {} } }
globalThis.getApp = () => app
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
