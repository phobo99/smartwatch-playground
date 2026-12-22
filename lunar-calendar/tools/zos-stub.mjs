// Runs page, widget and service code in Node with fake @zos modules, for tests and mockups.
import { registerHooks } from 'node:module'

const names = new Proxy({}, { get: (_, key) => key })

/** The fake watch. now: a local Date. disk, alarms and globalData live on between screens. */
export const zos = {}
export function resetWatch(now) {
  Object.assign(zos, {
    now, disk: {}, alarms: new Map(), nextAlarm: 1, alarmFails: false, permission: 2, notified: [],
    app: { _options: { globalData: {} } }, widgets: [], pushed: [], timers: [],
  })
}
resetWatch(new Date(2026, 11, 21, 8))

const modules = {
  '@zos/ui': {
    widget: names, prop: names, align: names, text_style: names,
    setStatusBarVisible() {},
    createWidget(type, options) {
      const item = { type, ...options }
      item.setProperty = (key, value) => {
        if (key !== 'MORE') throw new Error(`unexpected prop ${key}`)
        if (type === 'BUTTON') throw new Error('buttons are recreated, not updated')
        zos.updates++
        Object.assign(item, value)
      }
      zos.created++
      zos.widgets.push(item)
      return item
    },
    deleteWidget(item) {
      if (!zos.widgets.includes(item)) throw new Error('deleted twice')
      zos.widgets = zos.widgets.filter((other) => other !== item)
    },
  },
  '@zos/router': {
    push: ({ url, params }) => zos.pushed.push(params === undefined ? url : `${url}?${params}`),
    back: () => zos.pushed.push('back'),
  },
  '@zos/page': {
    SCROLL_MODE_SWIPER: 1, SCROLL_ANIMATION_NONE: 0,
    setScrollMode: ({ options }) => { zos.swiper = options },
    getSwiperIndex: () => zos.screen + 1,
    swipeToIndex: ({ index }) => { zos.screen = index },
    scrollTo() {},
  },
  '@zos/interaction': { showToast: ({ content }) => { zos.toast = content } },
  '@zos/sensor': {
    Time: class {
      getDate() { return zos.now.getDate() }
      getMonth() { return zos.now.getMonth() + 1 }
      getFullYear() { return zos.now.getFullYear() }
      getHours() { return zos.now.getHours() }
      onPerMinute(callback) { zos.onPerMinute = callback }
    },
  },
  '@zos/storage': {
    LocalStorage: class {
      getItem(key, fallback) { return zos.disk[key] ?? fallback }
      setItem(key, value) { zos.disk[key] = value }
    },
  },
  '@zos/app': {
    queryPermission: ({ permissions }) => permissions.map(() => zos.permission),
    requestPermission: ({ callback }) => { zos.answerPermission = callback },
  },
  '@zos/alarm': {
    REPEAT_ONCE: 0,
    set(options) {
      if (zos.alarmFails) return 0
      zos.alarms.set(zos.nextAlarm, options)
      return zos.nextAlarm++
    },
    cancel: (id) => { zos.alarms.delete(id) },
    getAllAlarms: () => [...zos.alarms.keys()],
  },
  '@zos/notification': { notify: (options) => zos.notified.push(options) },
}

globalThis.zosModules = modules
globalThis.getApp = () => zos.app
globalThis.Page = globalThis.SecondaryWidget = globalThis.AppService = (options) => { zos.options = options }
const RealDate = Date
Date.now = () => (zos.now ? zos.now.getTime() : new RealDate().getTime())

registerHooks({
  resolve: (id, context, next) => (modules[id] ? { url: `zos:${id}`, shortCircuit: true } : next(id, context)),
  load(url, context, next) {
    if (!url.startsWith('zos:')) return next(url, context)
    const id = url.slice(4)
    const source = Object.keys(modules[id])
      .map((key) => `export const ${key} = globalThis.zosModules['${id}'].${key}`).join('\n')
    return { format: 'module', source, shortCircuit: true }
  },
})

/** Opens a page, widget or service as the watch does, with empty widgets, and returns the watch. */
export async function open(file, params) {
  Object.assign(zos, { widgets: [], pushed: [], created: 0, updates: 0, screen: 0, swiper: null, toast: '' })
  await import(`../${file}`)
  zos.options = cache[file] || zos.options
  cache[file] = zos.options
  if (zos.options.onInit) zos.options.onInit(params)
  if (zos.options.build) zos.options.build()
  return zos
}
const cache = {}

export const texts = () => zos.widgets.map((item) => item.text).filter(Boolean)
export function tap(label) {
  const found = zos.widgets.find((w) => w.type === 'BUTTON' && w.text === label)
  if (!found) throw new Error(`no button "${label}" among ${texts().join(' | ')}`)
  found.click_func()
}
/** Taps the row or day cell under a text. */
export function tapOn(label, nth = 0) {
  const { x, y, w, h } = zos.widgets.filter((item) => item.type === 'TEXT' && item.text === label)[nth]
  const [cx, cy] = [x + w / 2, y + h / 2]
  zos.widgets.find((b) => b.normal_src && cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h).click_func()
}
