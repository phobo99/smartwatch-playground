// Minimal Zepp runtime for node: resolves @zos/* to recording stubs.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { registerHooks } from 'node:module'

const ASSETS = new URL('../assets/390x450-amazfit-bip-6/', import.meta.url)
export const zepp = {}
export function reset() {
  Object.assign(zepp, {
    widgets: [], disk: {}, alarms: new Map(), nextId: 0, maxAlarms: Infinity, granted: true,
    sent: [], pushed: null, backs: 0, swiper: null, index: 0, files: {}, reads: [],
    askResult: 0, answer: [2, 2], pending: null, failStorage: false,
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
    SCROLL_MODE_SWIPER: 1, SCROLL_ANIMATION_NONE: 0,
    setScrollMode: (o) => { zepp.swiper = o.options },
    swipeToIndex: ({ index }) => { zepp.index = index },
  },
  '@zos/storage': {
    // Like the real one, an instance reads the file once and then uses its memory.
    LocalStorage: class {
      data = { ...zepp.disk }
      getItem(k, d) {
        if (zepp.failStorage) throw new Error('storage')
        return k in this.data ? this.data[k] : d
      }
      setItem(k, v) { this.data[k] = v; zepp.disk = { ...this.data } }
    },
  },
  '@zos/fs': {
    O_RDONLY: 0,
    statAssetsSync({ path }) {
      const file = new URL(path, ASSETS)
      return existsSync(file) ? { size: statSync(file).size } : undefined
    },
    openAssetsSync({ path }) {
      zepp.reads.push(path)
      const fd = Object.keys(zepp.files).length + 3
      zepp.files[fd] = readFileSync(new URL(path, ASSETS))
      return fd
    },
    readSync({ fd, buffer }) {
      const data = zepp.files[fd]
      new Uint8Array(buffer).set(data.subarray(0, buffer.byteLength))
      return Math.min(data.length, buffer.byteLength)
    },
    closeSync({ fd }) { delete zepp.files[fd] },
  },
  '@zos/notification': { notify: (o) => { zepp.sent.push(o); return 1 } },
  '@zos/app': {
    queryPermission: ({ permissions }) => permissions.map(() => (zepp.granted ? 2 : 0)),
    // askResult 0: the user is asked; zepp.pending() gives zepp.answer to the callback. 1: cannot ask.
    requestPermission({ permissions, callback }) {
      if (zepp.askResult === 1) return 1
      zepp.pending = () => {
        zepp.granted = zepp.answer.every((r) => r === 2)
        callback(permissions.map((_, i) => zepp.answer[i]))
      }
      return 0
    },
  },
  '@zos/alarm': {
    REPEAT_ONCE: 0,
    set(o) {
      if (zepp.alarms.size >= zepp.maxAlarms || !zepp.granted) return 0
      assert.ok(o.time * 1000 > Date.now(), 'alarm in the past')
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
