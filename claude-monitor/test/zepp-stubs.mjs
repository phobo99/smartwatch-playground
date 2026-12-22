// Minimal Zepp runtime for node: resolves @zos/* and @zeppos/zml/* to recording stubs.
import { registerHooks } from 'node:module'

export const zepp = { widgets: [], toasts: [], vibrations: 0, settings: {}, respond: null, disk: {} }

const names = new Proxy({}, { get: (_, key) => key })
zepp.modules = {
  '@zos/ui': {
    widget: names, prop: names, align: names, text_style: names,
    setStatusBarVisible() {},
    showToast: (o) => { zepp.toasts.push(o.text) },
    deleteWidget(w) {
      if (!zepp.widgets.includes(w)) throw new Error('deleted twice')
      zepp.widgets = zepp.widgets.filter((x) => x !== w)
    },
    createWidget(type, options) {
      const w = { type, visible: true, ...options }
      w.setProperty = (key, value) => {
        if (key === 'TEXT') w.text = value
        else if (key === 'COLOR') w.color = value
        else if (key === 'VISIBLE') w.visible = value
        else if (key === 'MORE') Object.assign(w, value)
        else throw new Error(`unexpected prop ${key}`)
      }
      zepp.widgets.push(w)
      return w
    },
  },
  '@zos/router': { push: (o) => { zepp.pushed = o } },
  '@zos/page': { SCROLL_MODE_FREE: 0, SCROLL_MODE_SWIPER: 1, setScrollMode: (o) => { zepp.swiper = o.options } },
  '@zos/storage': {
    localStorage: { getItem: (k, d) => zepp.disk[k] ?? d, setItem: (k, v) => { zepp.disk[k] = v } },
  },
  '@zos/display': { setPageBrightTime() {} },
  '@zos/sensor': {
    VIBRATOR_SCENE_NOTIFICATION: 5,
    Vibrator: class {
      start() { zepp.vibrations++ }
      stop() {}
    },
  },
  '@zeppos/zml/base-app': { BaseApp: (o) => o },
  '@zeppos/zml/base-page': { BasePage: (o) => ({ ...o, request: (req) => zepp.respond(req) }) },
  '@zeppos/zml/base-side': {
    BaseSideService: (o) => o,
    settingsLib: { getItem: (key) => zepp.settings[key] ?? null },
  },
}

globalThis.zeppStub = zepp
for (const kind of ['App', 'Page', 'SecondaryWidget', 'AppSideService', 'AppSettingsPage']) {
  globalThis[kind] = (options) => { zepp[kind] = options }
}
for (const kind of ['View', 'Text', 'TextInput']) {
  globalThis[kind] = (props, children) => ({ kind, props, children })
}

registerHooks({
  resolve: (id, context, next) =>
    zepp.modules[id] ? { url: `zepp:${id}`, shortCircuit: true } : next(id, context),
  load(url, context, next) {
    if (!url.startsWith('zepp:')) return next(url, context)
    const id = url.slice(5)
    const source = Object.keys(zepp.modules[id])
      .map((key) => `export const ${key} = globalThis.zeppStub.modules['${id}'].${key}`).join('\n')
    return { format: 'module', source, shortCircuit: true }
  },
})

// Sends one watch request through the real app-side code.
export const askPhone = (req) => new Promise((resolve, reject) =>
  zepp.AppSideService.onRequest(req, (err, data) => (err ? reject(err) : resolve(data))))

// Draw every widget at once, so tests can look at all swipe screens right away.
globalThis.drawAtOnce = true
