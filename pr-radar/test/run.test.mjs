// Executes the real pages, side service and settings code against stubbed Zepp modules.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { beforeEach, test } from 'node:test'
import { full, github as answer, reply, TOKEN } from './fixtures.mjs'

const names = new Proxy({}, { get: (_, key) => key })
const z = (globalThis.zeppStub = { widgets: [], disk: {}, settings: {}, globalData: {} })
class LocalStorage {
  getItem(k, d) { return z.disk[k] ?? d }
  setItem(k, v) { z.disk[k] = v }
}
z.modules = {
  '@zos/ui': {
    widget: names, align: names, prop: names, text_style: names,
    setStatusBarVisible: (v) => { z.statusBar = v },
    createWidget(type, options) {
      const w = { type, ...options, setProperty: (k, v) => { assert.equal(k, 'MORE'); Object.assign(w, v) } }
      z.widgets.push(w)
      return w
    },
    deleteWidget(w) {
      assert.ok(z.widgets.includes(w), 'deleted twice')
      assert.ok(!z.inClick, 'deleted inside a click handler')
      z.widgets = z.widgets.filter((x) => x !== w)
    },
  },
  '@zos/router': { push: (o) => { z.pushed = o }, replace: (o) => { z.replaced = o } },
  '@zos/page': {
    SCROLL_MODE_SWIPER: 1, SCROLL_ANIMATION_NONE: 0,
    setScrollMode: (o) => { z.swiper = o.options }, swipeToIndex: (o) => { z.swipedTo = o.index }, getSwiperIndex: () => z.screen,
  },
  '@zos/display': { setPageBrightTime: (o) => { z.bright = o.brightTime } },
  '@zos/sensor': { VIBRATOR_SCENE_NOTIFICATION: 5, Vibrator: class { start() { z.buzz++ } stop() {} } },
  '@zos/storage': { LocalStorage, localStorage: new LocalStorage() },
  '@zeppos/zml/base-app': { BaseApp: (o) => o },
  '@zeppos/zml/base-page': { BasePage: (o) => o },
  '@zeppos/zml/base-side': { BaseSideService: (o) => o, settingsLib: { getItem: (k) => z.settings[k] ?? null } },
}
registerHooks({
  resolve: (id, context, next) => (z.modules[id] ? { url: `zepp:${id}`, shortCircuit: true } : next(id, context)),
  load(url, context, next) {
    if (!url.startsWith('zepp:')) return next(url, context)
    const id = url.slice(5)
    const source = Object.keys(z.modules[id]).map((k) => `export const ${k} = globalThis.zeppStub.modules['${id}'].${k}`).join('\n')
    return { format: 'module', source, shortCircuit: true }
  },
})

for (const kind of ['App', 'Page', 'SecondaryWidget', 'AppSideService', 'AppSettingsPage']) {
  globalThis[kind] = (options) => { z[kind] = options }
}
for (const type of ['View', 'Text', 'TextInput', 'Button', 'Link']) {
  globalThis[type] = (props, children) => ({ type, props, children })
}
const logged = []
for (const level of ['log', 'info', 'warn', 'error', 'debug']) console[level] = (...args) => logged.push(args)

for (const file of ['app', 'secondary-widget/index', 'app-side/index', 'setting/index']) await import(`../${file}.js`)
const pages = {}
for (const name of ['index', 'list', 'detail', 'settings']) {
  await import(`../page/${name}.js`)
  pages[name] = z.Page
}

const shown = () => z.widgets.map((w) => w.text ?? w.content).filter(Boolean)
const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0)) }
const tap = async (text) => {
  const w = z.widgets.find((b) => b.type === 'BUTTON' && (typeof text === 'number' ? b.normal_src : b.text === text))
  assert.ok(w, `no button ${text}`)
  z.inClick = true
  w.click_func()
  z.inClick = false
  await settle()
}
let github, asked, sent
// Pages talk to the real side service; what crosses the link is recorded.
async function open(name, params) {
  z.widgets = []
  const p = Object.create(pages[name])
  p.globalData = z.globalData
  p.request = (req) => new Promise((resolve, reject) => {
    asked.push(req)
    z.AppSideService.onRequest(JSON.parse(JSON.stringify(req)), (err, result) => {
      sent.push(JSON.stringify(result))
      if (err) reject(err)
      else resolve(JSON.parse(JSON.stringify(result)))
    })
  })
  p.onInit?.(params)
  p.build()
  return p
}

beforeEach(() => {
  Object.assign(z, { widgets: [], disk: {}, settings: { githubToken: TOKEN }, globalData: {}, pushed: null, replaced: null, swipedTo: null, bright: null, screen: 1, buzz: 0 })
  asked = []
  sent = []
  github = answer
  globalThis.fetch = async (options) => github(options)
})

test('app.json: every page, icon and asset exists', () => {
  const root = new URL('../', import.meta.url)
  const { targets } = JSON.parse(readFileSync(new URL('app.json', root)))
  const { module } = targets['390x450-amazfit-bip-6']
  const files = [...module.page.pages, module['secondary-widget'].widgets[0].path, module['app-side'].path, module.setting.path].map((p) => `${p}.js`)
  files.push(...['icon.png', 'preview_en-US.png', 'fonts/Medium.ttf', 'fonts/Bold.ttf', 'glow.png'].map((f) => `assets/390x450-amazfit-bip-6/${f}`))
  for (const file of files) assert.ok(existsSync(new URL(file, root)), file)
})

test('home: loading, then all screens; the token stays on the phone and out of logs', async () => {
  const p = await open('index')
  assert.equal(z.statusBar, false)
  assert.deepEqual(z.swiper, { height: 450, count: 5 })
  assert.ok(shown().includes('đang tải…'))
  await settle()
  for (const t of ['Thêm trang cài đặt', 'CI của 9 PR', '4987/5000']) assert.ok(shown().includes(t), t)
  assert.ok(!shown().includes('đang tải…'))
  assert.deepEqual(asked, [{ method: 'GET_PRS', params: { sort: 'updated', hideDrafts: false, lists: ['review', 'mine', 'own'] } }])
  p.onDestroy()
  const one = await open('detail', '{"repo":"mai-demo/web-shop","number":402}')
  await settle()
  one.onDestroy()
  assert.equal(sent.length, 2)
  github = async () => { throw new Error(`failed with ${TOKEN}`) }
  await open('index')
  await settle()
  assert.ok(![sent, asked, logged, z.disk, z.globalData, shown()].some((v) => JSON.stringify(v).includes(TOKEN)))
})

test('failed refresh keeps old data; double taps make one request', async () => {
  await open('index')
  await settle()
  github = async () => { await new Promise((r) => setTimeout(r, 5)); throw new Error('offline') }
  const button = z.widgets.find((w) => w.text === 'Làm mới')
  button.click_func()
  button.click_func()
  await new Promise((r) => setTimeout(r, 30))
  assert.equal(sent.length, 2)
  assert.ok(shown().includes('Không có mạng') && shown().includes('Thêm trang cài đặt'))
  assert.equal(z.buzz, 0)
})

test('navigation: position is restored and fresh data is not asked for again', async () => {
  const p = await open('index')
  await settle()
  await tap('5')
  assert.deepEqual(z.pushed, { url: 'page/list', params: 'review' })
  await tap(1) // a row
  assert.equal(z.pushed.url, 'page/detail')
  assert.deepEqual(JSON.parse(z.pushed.params), { repo: 'mai-demo/notes', number: 12 })
  z.screen = 5
  await tap('Cài đặt')
  assert.equal(z.pushed.url, 'page/settings')
  p.onDestroy()
  await open('index')
  assert.equal(z.swipedTo, 4)
  assert.equal(asked.length, 1)
  assert.ok(shown().includes('Thêm trang cài đặt'))
})

test('buzzes only for news found while the app is open, and only when allowed', async () => {
  const changed = structuredClone(full)
  changed.data.review.nodes.push({ ...changed.data.review.nodes[0], number: 999, updatedAt: new Date().toISOString() })
  changed.data.mine.nodes[0].statusCheckRollup.state = 'FAILURE'

  await open('index')
  await settle()
  await tap('Làm mới')
  assert.equal(z.buzz, 0) // same data
  github = async () => reply(changed)
  await tap('Làm mới')
  assert.equal(z.buzz, 1)
  assert.ok(shown().includes('mới: 1 review, 1 CI lỗi'))
  await tap('Làm mới')
  assert.equal(z.buzz, 1)

  z.globalData = {} // the app was closed and opened again
  github = answer
  await open('index')
  await settle()
  assert.equal(z.buzz, 1)
  z.disk.settings = '{"vibrate":false}'
  await open('index')
  await settle()
  github = async () => reply(changed)
  await tap('Làm mới')
  assert.equal(z.buzz, 1)
})

test('auto refresh runs each minute, waits for the rate limit, stops when closed', async (t) => {
  z.disk.settings = '{"auto":true}'
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() })
  const flush = async () => { for (let i = 0; i < 30; i++) await Promise.resolve() }
  const p = await open('index')
  await flush()
  assert.equal(z.bright, 120000)
  t.mock.timers.tick(60000)
  await flush()
  assert.equal(asked.length, 2)
  github = async () => reply('', 429, { 'retry-after': '300' })
  t.mock.timers.tick(60000)
  await flush()
  t.mock.timers.tick(299000)
  await flush()
  assert.equal(asked.length, 3)
  t.mock.timers.tick(1000)
  await flush()
  assert.equal(asked.length, 4)
  p.onDestroy()
  t.mock.timers.tick(600000)
  await flush()
  assert.equal(asked.length, 4)
})

test('settings page: taps are saved and change the next request', async () => {
  const p = await open('index')
  await settle()
  await open('settings')
  await tap('Mới cập nhật')
  await tap('Ẩn PR nháp · tắt')
  await tap('PR khác ở repo tôi · bật')
  assert.ok(shown().includes('Cũ nhất') && shown().includes('Ẩn PR nháp · bật'))
  assert.equal(new Set(z.widgets).size, z.widgets.length)
  p.onResume() // systems that keep the home page alive
  assert.deepEqual(z.replaced, { url: 'page/index' })
  await open('index')
  await settle()
  assert.equal(z.swiper.count, 4)
  assert.deepEqual(asked.at(-1).params, { sort: 'oldest', hideDrafts: true, lists: ['review', 'mine'] })
  assert.ok(!shown().includes('nháp: Sửa lỗi chính tả'))
})

test('detail: summary first, then details, cached, errors keep the saved numbers', async () => {
  await (await open('index')).onDestroy()
  await open('index')
  await settle()
  const params = '{"repo":"mai-demo/web-shop","number":402}'
  asked = []
  const first = await open('detail', params)
  assert.ok(shown().includes('đang tải chi tiết…') && shown().includes('cần sửa'))
  await settle()
  assert.deepEqual(asked, [{ method: 'GET_PR', params: { repo: 'mai-demo/web-shop', number: 402 } }])
  assert.ok(shown().includes('+1240 -86') && shown().includes('https://github.com/mai-demo/web-shop/pull/402'))
  first.onDestroy()
  await open('detail', params)
  assert.equal(asked.length, 1)
  assert.ok(shown().includes('+1240 -86'))
  github = async () => reply({ data: { repository: null }, errors: [{ type: 'NOT_FOUND', message: 'x' }] })
  await tap('Làm mới')
  assert.equal(asked.length, 2)
  assert.ok(shown().some((t) => t.startsWith('Không thấy PR')) && shown().includes('+1240 -86'))
})

test('list page opens a PR; an empty watch does not crash', async () => {
  await open('list', 'mine')
  assert.ok(shown().includes('chưa có dữ liệu'))
  await open('index')
  await settle()
  await open('list', 'own')
  await tap(1)
  assert.deepEqual(JSON.parse(z.pushed.params), { repo: 'mai-demo/web-shop', number: 31 })
})

test('swipe widget shows the last saved result and opens the page', async () => {
  z.SecondaryWidget.build()
  assert.ok(shown().includes('Chưa có dữ liệu'))
  const own = z.widgets
  await open('index')
  await settle()
  z.widgets = own
  z.SecondaryWidget.onResume()
  assert.ok(shown().includes('3 PR lỗi CI') && shown().some((t) => /^cập nhật \d\d:\d\d$/.test(t)))
  assert.equal(sent.length, 1) // the widget itself never calls the phone
  await tap(0)
  assert.equal(z.pushed.url, 'page/index')
})

test('no token, broken cache, phone unreachable, closed while loading', async () => {
  z.settings = {}
  z.disk = { lastResult: '{broken', settings: 'x', details: '[' }
  await open('index')
  await settle()
  assert.ok(shown().includes('Chưa có token'))

  z.widgets = []
  const p = Object.create(pages.index)
  p.globalData = {}
  p.request = () => Promise.reject(new Error('shake timeout'))
  p.build()
  await settle()
  assert.ok(shown().includes('Mất nối điện thoại'))

  const closing = await open('index')
  closing.onDestroy()
  z.widgets = []
  await settle()
  assert.equal(z.widgets.length, 0)
})

test('phone settings page saves, hides and removes the token', () => {
  const store = {}
  const settingsStorage = {
    getItem: (k) => store[k], setItem: (k, v) => { store[k] = v }, removeItem: (k) => { delete store[k] },
  }
  const find = (node, type) => [node].flat(9).flatMap((n) =>
    (n && n.type ? [...(n.type === type ? [n] : []), ...find(n.children ?? [], type)] : []))
  const build = () => z.AppSettingsPage.build({ settingsStorage })

  let tree = build()
  assert.equal(find(tree, 'Button').length, 0)
  assert.match(find(tree, 'Link')[0].props.source, /pull_requests=read&statuses=read$/) // no wider permissions
  find(tree, 'TextInput')[0].props.onChange(` ${TOKEN}\n`)
  assert.equal(store.githubToken, TOKEN)
  find(tree, 'TextInput')[1].props.onChange('a/b/c')
  tree = build()
  assert.ok(!JSON.stringify(tree).includes(TOKEN))
  assert.match(JSON.stringify(tree), /Bộ lọc sai/)
  find(tree, 'Button')[0].props.onClick()
  assert.ok(!('githubToken' in store))
})
