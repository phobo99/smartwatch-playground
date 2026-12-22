// Minimal Zepp runtime for node: resolves @zos/* to recording stubs.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'

const ASSETS = new URL('../assets/390x450-amazfit-bip-6/', import.meta.url)
export const zepp = {}
export function reset() {
  Object.assign(zepp, {
    widgets: [], disk: {}, alarms: new Map(), nextId: 0, maxAlarms: Infinity, granted: true, refuse: false, asked: 0,
    sent: [], pushed: null, replaced: null, backs: 0, relaunch: false, swiper: null, index: 0, vibrations: 0, bright: 0,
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
  '@zos/router': { push: (o) => { zepp.pushed = o }, replace: (o) => { zepp.replaced = o }, back: () => { zepp.backs++ } },
  '@zos/page': {
    SCROLL_MODE_SWIPER: 1, SCROLL_ANIMATION_NONE: 0,
    setScrollMode: (o) => { zepp.swiper = o.options },
    swipeToIndex: ({ index }) => { zepp.index = index },
  },
  '@zos/storage': {
    // Like the real one, an instance reads the file once and then uses its memory.
    LocalStorage: class {
      data = { ...zepp.disk }
      getItem(k, d) { return k in this.data ? this.data[k] : d }
      setItem(k, v) { this.data[k] = v; zepp.disk = { ...zepp.disk, [k]: v } }
      removeItem(k) { delete this.data[k]; const d = { ...zepp.disk }; delete d[k]; zepp.disk = d }
    },
  },
  '@zos/display': {
    setWakeUpRelaunch: (o) => { zepp.relaunch = o.relaunch },
    setPageBrightTime: (o) => { zepp.bright = o.brightTime; return 0 },
  },
  '@zos/sensor': {
    VIBRATOR_SCENE_SHORT_MIDDLE: 1,
    Vibrator: class {
      start(o) {
        assert.equal(o.mode, 1)
        zepp.vibrations++
      }
    },
  },
  '@zos/notification': { notify: (o) => { zepp.sent.push(o); return 1 } },
  '@zos/app': {
    queryPermission: ({ permissions }) => permissions.map(() => (zepp.granted ? 2 : 0)),
    requestPermission({ callback }) {
      zepp.asked++
      if (zepp.refuse) return callback([0, 0])
      zepp.granted = true
      zepp.maxAlarms = Infinity
      callback([2, 2])
    },
  },
  '@zos/alarm': {
    REPEAT_ONCE: 0,
    set(o) {
      if (zepp.alarms.size >= zepp.maxAlarms) return 0
      assert.ok(o.time * 1000 >= Date.now(), 'alarm in the past')
      assert.equal(typeof o.param, 'string')
      zepp.alarms.set(++zepp.nextId, o)
      return zepp.nextId
    },
    cancel: (id) => { zepp.alarms.delete(id); return 0 },
    getAllAlarms: () => [...zepp.alarms.keys()],
  },
}

const app = { _options: { globalData: {} } }
globalThis.getApp = () => app
globalThis.zeppModules = modules
for (const kind of ['Page', 'SecondaryWidget', 'AppService']) {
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
