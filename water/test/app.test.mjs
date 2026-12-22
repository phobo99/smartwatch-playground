// Runs the real pages, widget and service against stubbed @zos modules.
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { loadEntry, reset, zepp } from './zepp-stubs.mjs'
import { samples } from '../tools/samples.mjs'
import { MAX_ALARMS, MIN } from '../utils/water.js'

const main = await loadEntry('Page', 'page/index')
const dayPage = await loadEntry('Page', 'page/day')
const settings = await loadEntry('Page', 'page/settings')
const swipe = await loadEntry('SecondaryWidget', 'secondary-widget/index')
const service = await loadEntry('AppService', 'app-service/remind')
const APP = JSON.parse(readFileSync(new URL('../app.json', import.meta.url)))

function open(page, params) {
  zepp.widgets = []
  if (page.onInit) page.onInit(params)
  page.build()
}
const shown = () => zepp.widgets.filter((w) => w.text !== undefined).map((w) => w.text)
const has = (...texts) => texts.forEach((t) => assert.ok(shown().includes(t), `"${t}" not in ${shown().join(' | ')}`))
const hasNot = (t) => assert.ok(!shown().includes(t), `"${t}" shown`)
const tap = (text) => {
  const button = zepp.widgets.find((w) => w.type === 'BUTTON' && w.text === text)
  assert.ok(button, `no button "${text}"`)
  button.click_func()
}
const saved = () => JSON.parse(zepp.disk['water.v1'])
const alarmTimes = () => [...zepp.alarms.values()].map((a) => a.time * 1000).sort((a, b) => a - b)
const at = (h, m, day = 22) => new Date(2026, 11, day, h, m).getTime()

// What the watch does: when an alarm is due it is removed and the service runs.
function ring() {
  const [id, alarm] = [...zepp.alarms].sort((a, b) => a[1].time - b[1].time)[0]
  mock.timers.setTime(alarm.time * 1000)
  zepp.alarms.delete(id)
  assert.ok(APP.targets['390x450-amazfit-bip-6'].module['app-service'].services.includes(alarm.url) && alarm.store)
  service.onInit(alarm.param)
}

function turnRemindersOn() {
  open(settings, 'remind')
  tap('Nhắc: tắt')
  has('Nhắc: bật')
}

test.beforeEach(() => {
  reset()
  mock.timers.enable({ apis: ['setInterval', 'Date'], now: at(9, 0) })
})
test.afterEach(() => { main.onDestroy(); swipe.onDestroy(); mock.timers.reset() })

test('add, undo and the day rolling over while the page stays open', () => {
  open(main)
  has('0', '/ 2000 ml', '0 cốc', '+1 cốc · 250 ml', 'còn 2000 ml')
  hasNot('Hoàn tác')
  tap('+1 cốc · 250 ml')
  tap('+1 cốc · 250 ml')
  has('500', '2 cốc', 'còn 1500 ml', '09:00', '2 cốc · 500/2000 ml')
  tap('Hoàn tác')
  has('250', '1 cốc')
  assert.deepEqual(saved().days['2026-12-22'].logs, [[540, 250]])
  mock.timers.tick(15 * 60 * MIN)
  has('0', '0 cốc', 'Chưa uống cốc nào')
  assert.equal(zepp.alarms.size, 0) // reminders are off by default
})

test('reaching the goal shows the streak', () => {
  open(main)
  for (let i = 0; i < 8; i++) tap('+1 cốc · 250 ml')
  has('2000', 'Đạt mục tiêu · chuỗi 1 ngày', '1/7 ngày')
})

test('the widget logs directly, the rest of it opens the app, and the page sees it', () => {
  open(swipe)
  tap('+1 cốc · 250 ml')
  has('250', '1 cốc')
  hasNot('Hoàn tác')
  zepp.widgets.find((w) => w.normal_src === 'tap_full.png').click_func()
  assert.equal(zepp.pushed.url, 'page/index')
  const widgets = zepp.widgets
  open(main)
  has('250')
  tap('+1 cốc · 250 ml')
  open(settings, 'glass')
  tap('500 ml')
  zepp.widgets = widgets
  swipe.onResume()
  has('500', '2 cốc', '+1 cốc · 500 ml')
})

test('reminders ring with the app closed, only when nothing was drunk, and keep going', () => {
  turnRemindersOn()
  has('Lần nhắc tới: 10:30')
  assert.equal(zepp.alarms.size, MAX_ALARMS)
  open(swipe)
  mock.timers.tick(30 * MIN)
  tap('+1 cốc · 250 ml') // 9:30: the chain moves
  swipe.onDestroy()
  assert.equal(alarmTimes()[0], at(11, 0))
  assert.equal(zepp.alarms.size, MAX_ALARMS)
  for (let i = 0; i < 12; i++) ring()
  // 11:00 ... 21:30 today, then 9:30 tomorrow onwards, each with a notification.
  assert.equal(zepp.sent.length, 12)
  assert.equal(zepp.sent[0].content, 'Đã 1 giờ 30 phút chưa uống. Hôm nay 250/2000 ml.')
  assert.ok(zepp.sent.every((n) => n.title && Array.isArray(n.actions)))
  assert.equal(zepp.alarms.size, MAX_ALARMS) // topped up each time, never more
  assert.equal(Date.now(), at(14, 0, 23))
  open(main)
  has('còn 2000 ml · nhắc 15:30')
})

test('a reminder planned before a glass stays quiet', () => {
  turnRemindersOn()
  const old = [...zepp.alarms.values()]
  mock.timers.tick(80 * MIN)
  // Another bundle writes a glass without the alarms changing (as if it had failed).
  const state = saved()
  state.days['2026-12-22'] = { goal: 2000, logs: [[620, 250]] }
  zepp.disk['water.v1'] = JSON.stringify(state)
  mock.timers.tick(10 * MIN)
  service.onInit(old[0].param)
  assert.equal(zepp.sent.length, 0)
  assert.equal(alarmTimes()[0], at(11, 50))
})

test('permission refused, then granted from the settings', () => {
  zepp.granted = false
  zepp.refuse = true
  turnRemindersOn()
  has('Chưa được cấp quyền nhắc', 'Cấp quyền')
  assert.equal(zepp.alarms.size, 0)
  open(main)
  has('Nhắc uống: chưa cấp quyền')
  main.onDestroy()
  zepp.refuse = false
  open(settings, 'remind')
  tap('Cấp quyền')
  has('Lần nhắc tới: 10:30')
  assert.equal(zepp.alarms.size, MAX_ALARMS)
})

test('the watch refusing alarms is shown, lost alarms are set again', () => {
  zepp.maxAlarms = 3
  turnRemindersOn()
  has('Đồng hồ không cho đặt nhắc')
  open(main)
  has('Nhắc uống: lỗi đặt chuông')
  main.onDestroy()
  zepp.maxAlarms = Infinity
  open(main)
  has('còn 2000 ml · nhắc 10:30')
  main.onDestroy()
  zepp.alarms.clear()
  open(main)
  assert.equal(zepp.alarms.size, MAX_ALARMS)
  main.onDestroy()
  open(settings, 'remind')
  tap('Nhắc: bật')
  assert.equal(zepp.alarms.size, 0)
})

test('settings: goal, hours, interval', () => {
  open(settings, 'goal')
  tap('+')
  has('2250 ml', 'khoảng 9 cốc 250 ml')
  open(settings, 'hours')
  tap('-')
  has('7:30')
  turnRemindersOn()
  tap('2 giờ')
  has('Lần nhắc tới: 11:00', 'Chỉ nhắc từ 7:30 đến 22:00, khi chưa uống trong khoảng đó và chưa đạt mục tiêu.')
  open(main)
  has('/ 2250 ml')
  tap('+1 cốc · 250 ml')
  has('còn 2000 ml · nhắc 11:00')
})

test('7 days chart opens a day; screens come back where they were', () => {
  open(main)
  tap('+1 cốc · 250 ml')
  const bars = zepp.widgets.filter((w) => w.normal_src === 'tap_col.png')
  assert.equal(bars.length, 7)
  bars[6].click_func()
  assert.deepEqual(zepp.pushed, { url: 'page/day', params: '2026-12-22' })
  zepp.swiper.modeParams.on_page(2)
  main.onDestroy()
  open(dayPage, zepp.pushed.params)
  has('Hôm nay', '1 cốc · 250/2000 ml', '09:00')
  tap('Trước')
  has('T2 21/12', 'Chưa uống cốc nào')
  tap('Sau')
  has('Hôm nay')
  open(main)
  assert.equal(zepp.index, 2)
  zepp.widgets.filter((w) => w.normal_src === 'tap_tile.png')[2].click_func()
  assert.deepEqual(zepp.pushed, { url: 'page/settings', params: 'remind' })
})

test('broken saved data still opens', () => {
  zepp.disk['water.v1'] = '{"v":1,"days":{"x":1},"cfg":[]}'
  zepp.disk['water.alarms.v1'] = 'oops'
  open(main)
  has('0', '/ 2000 ml')
})

test('everything stays inside the rounded screen and buttons are easy to hit', () => {
  const R = 86
  for (const [name, ops] of Object.entries(samples())) {
    for (const op of ops) {
      if (op.type === 'image' && op.src === 'glow') continue // the glass cuts its corners
      if (op.src === 'tap_full') continue
      const what = `${name}: ${op.type} ${op.text ?? ''} at y=${op.y}`
      const edge = Math.min(op.y, 450 - op.y - op.h)
      assert.ok(edge >= 0, what)
      const inset = edge >= R ? 0 : R - Math.sqrt(R * R - (R - edge) ** 2)
      assert.ok(op.x >= inset && 390 - op.x - op.w >= inset, what)
      if (op.action) assert.ok(op.h >= 60, what)
      if (op.type === 'image') assert.ok(existsSync(new URL(`../assets/390x450-amazfit-bip-6/${op.src}.png`, import.meta.url)), op.src)
      if (op.type === 'tap') assert.ok(existsSync(new URL(`../assets/390x450-amazfit-bip-6/${op.src}_press.png`, import.meta.url)), op.src)
    }
    const taps = ops.filter((op) => op.action && op.src !== 'tap_full')
    taps.forEach((a, i) => taps.slice(i + 1).forEach((b) => assert.ok(
      a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${name}: overlapping taps`)))
  }
})

test('app.json points at files that exist', () => {
  const { module } = APP.targets['390x450-amazfit-bip-6']
  const files = [...module.page.pages, ...module['app-service'].services, ...module['secondary-widget'].widgets.map((w) => w.path)]
  files.forEach((f) => assert.ok(existsSync(new URL(`../${f}.js`, import.meta.url)), f))
  for (const f of ['icon.png', 'preview_en-US.png', 'fonts/Medium.ttf', 'fonts/Bold.ttf']) {
    assert.ok(existsSync(new URL(`../assets/390x450-amazfit-bip-6/${f}`, import.meta.url)), f)
  }
})
