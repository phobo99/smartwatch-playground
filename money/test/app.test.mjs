// Runs the real pages, widget and service against stubbed @zos modules.
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { loadEntry, reset, zepp } from './zepp-stubs.mjs'
import { samples } from '../tools/samples.mjs'

const main = await loadEntry('Page', 'page/index')
const amount = await loadEntry('Page', 'page/amount')
const list = await loadEntry('Page', 'page/list')
const month = await loadEntry('Page', 'page/month')
const bills = await loadEntry('Page', 'page/bills')
const bill = await loadEntry('Page', 'page/bill')
const billAdd = await loadEntry('Page', 'page/bill-add')
const swipe = await loadEntry('SecondaryWidget', 'secondary-widget/index')
const service = await loadEntry('AppService', 'app-service/bills')

const MIN = 60000
const DAY = 24 * 60 * MIN

let current
function open(page, params) {
  if (current && current !== page && current.onDestroy) current.onDestroy()
  current = page
  zepp.widgets = []
  if (page.onInit) page.onInit(params)
  page.build()
}
const shown = () => zepp.widgets.filter((w) => w.text !== undefined).map((w) => w.text)
const has = (...texts) => texts.forEach((t) => assert.ok(shown().includes(t), `"${t}" not in ${shown().join(' | ')}`))
const hasNot = (t) => assert.ok(!shown().includes(t), `"${t}" is shown`)
const tap = (text) => {
  const button = zepp.widgets.find((w) => w.type === 'BUTTON' && w.text === text)
  assert.ok(button, `no button "${text}" in ${shown().join(' | ')}`)
  button.click_func()
}
const taps = (src) => zepp.widgets.filter((w) => w.normal_src === `${src}.png`)
const month12 = () => JSON.parse(zepp.disk['v1.m.2026-12'] || '[]')
const cfg = () => JSON.parse(zepp.disk['v1.cfg'])

// The three taps: a category tile, a chip, Lưu.
function log(cat, chips) {
  open(amount, `c:${cat}`)
  chips.forEach(tap)
  tap('Lưu')
}

test.beforeEach(() => {
  reset()
  mock.timers.enable({ apis: ['setInterval', 'Date'], now: new Date(2026, 11, 22, 10, 0).getTime() })
})
test.afterEach(() => {
  [main, swipe, bills, bill].forEach((p) => p.onDestroy())
  current = null
  mock.timers.reset()
})

test('log in three taps, see it everywhere, undo it', () => {
  open(main)
  assert.equal(zepp.swiper.count, 7)
  has('0đ', 'chưa có khoản', 'Chưa đặt ngân sách', 'Chưa có hoá đơn')
  taps('tap_tile')[1].click_func()
  assert.deepEqual(zepp.pushed, { url: 'page/amount', params: 'c:1' })
  const mainWidgets = zepp.widgets
  open(amount, 'c:1')
  has('Cà phê', '0đ', 'Chọn số tiền rồi lưu')
  tap('30k')
  tap('Lưu')
  assert.equal(zepp.backs, 1)
  assert.deepEqual(month12(), [[22, 600, 1, 30000]])
  zepp.widgets = mainWidgets
  main.onResume()
  has('30.000đ', 'Hoàn tác', 'Cà phê 30k', 'Cà phê', '1 khoản')
  taps('tap_wide')[0].click_func()
  has('0đ', 'chưa có khoản')
  assert.deepEqual(month12(), [])
})

test('steppers, chips that add up, clearing', () => {
  open(amount, 'c:0')
  tap('+5k')
  has('5.000đ')
  tap('50k')
  tap('-5k')
  has('50.000đ')
  tap('500k')
  tap('500k')
  has('1.050.000đ')
  tap('+100k')
  has('1.100.000đ') // snaps to the step
  tap('Xoá')
  has('0đ')
  hasNot('Lưu')
})

test('the widget shows totals and the next bill, and a tile starts a log', () => {
  log(0, ['50k'])
  open(bills)
  open(billAdd)
  tap('Internet')
  open(swipe)
  assert.equal(zepp.widgets.filter((w) => w.type === 'BUTTON')[0].normal_src, 'tap_full.png')
  has('50.000đ', 'Tháng 12: 50.000đ', 'Internet', 'hạn hôm nay')
  taps('tap_tile')[4].click_func()
  assert.deepEqual(zepp.pushed, { url: 'page/amount', params: 'c:4' })
  const widgetWidgets = zepp.widgets
  log(4, ['200k'])
  zepp.widgets = widgetWidgets
  swipe.onResume()
  has('250.000đ')
})

test('budget: per day from what is left, and over budget', () => {
  log(0, ['100k'])
  mock.timers.tick(DAY)
  open(amount, 'g')
  has('Ngân sách tháng', 'Tắt ngân sách')
  tap('5tr')
  tap('Lưu')
  log(1, ['50k'])
  open(main)
  // (5tr - 100k) over the 9 days left including today
  has('544k mỗi ngày', 'hôm nay còn 494k · 9 ngày', '150k / 5tr', 'T12: 150k · hôm nay còn 494k')
  log(4, ['5tr'])
  open(main)
  has('Đã hết ngân sách tháng', 'đã vượt', '150k')
  open(amount, 'g')
  has('5.000.000đ')
  tap('Xoá')
  tap('Tắt ngân sách')
  assert.equal(cfg().budget, 0)
})

test('bills: add, due day, amount, paid logs it, undo payment, delete', () => {
  open(billAdd)
  tap('Điện')
  assert.deepEqual(zepp.replaced, { url: 'page/bill', params: '0' })
  open(bill, '0')
  has('Điện', 'ngày 22', 'Hạn hôm nay · hạn 22/12', 'Số tiền: chưa đặt', 'Đã trả')
  tap('+')
  tap('+')
  tap('+')
  has('ngày 25', 'Còn 3 ngày · hạn 25/12')
  const first = [...zepp.alarms.values()]
  assert.deepEqual(first.map((a) => new Date(a.time * 1000).getDate()), [25, 22, 25])
  assert.ok(first.every((a) => a.url === 'app-service/bills' && a.store && a.param.startsWith('r:')))
  const billWidgets = zepp.widgets
  tap('Số tiền: chưa đặt')
  assert.deepEqual(zepp.pushed, { url: 'page/amount', params: 'b:0' })
  open(amount, 'b:0')
  has('Tiền điện', 'Không đặt số tiền')
  tap('1tr')
  tap('200k')
  tap('Lưu')
  zepp.widgets = billWidgets
  bill.onResume()
  tap('Đã trả · ghi 1,2tr')
  has('Đã trả · hạn 25/01', 'Bỏ đánh dấu đã trả')
  assert.deepEqual(month12(), [[22, 600, 4, 1200000]])
  assert.ok([...zepp.alarms.values()].every((a) => a.time * 1000 > new Date(2027, 0, 1).getTime()))
  tap('Bỏ đánh dấu đã trả')
  assert.deepEqual(month12(), [])
  has('Còn 3 ngày · hạn 25/12')
  tap('Xoá hoá đơn')
  tap('Chạm lần nữa để xoá')
  assert.equal(cfg().bills.length, 0)
  assert.equal(zepp.alarms.size, 0)
  assert.equal(zepp.backs, 2)
})

test('with the app closed: a reminder notifies, its button marks paid, the next one is planned', () => {
  open(billAdd)
  tap('Nước')
  open(bill, '1')
  tap('+')
  tap('+')
  tap('+')
  open(amount, 'b:1')
  tap('200k')
  tap('Lưu')
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url)))
  const { services } = app.targets['390x450-amazfit-bip-6'].module['app-service']
  // Nothing is open from now on.
  mock.timers.tick(3 * DAY - 60 * MIN) // 25/12 09:00
  const due = [...zepp.alarms].find(([, a]) => a.time * 1000 === Date.now())
  assert.ok(due && services.includes(due[1].url))
  zepp.alarms.delete(due[0])
  service.onInit(due[1].param)
  const sent = zepp.sent.at(-1)
  assert.equal(sent.title, 'Hôm nay hạn trả Nước')
  assert.match(sent.content, /200\.000đ/)
  assert.equal(sent.actions[0].text, 'Đã trả')
  assert.ok(services.includes(sent.actions[0].file))
  assert.equal(zepp.alarms.size, 2) // January: early and on the day
  service.onInit(sent.actions[0].param)
  assert.equal(cfg().bills[0].p, '2026-12')
  assert.deepEqual(month12(), [[25, 540, 4, 200000]])
  // A reminder for a bill that was paid in the meantime stays quiet.
  const before = zepp.sent.length
  service.onInit(`r:${Math.floor(new Date(2026, 11, 25, 9).getTime() / 1000)}`)
  assert.equal(zepp.sent.length, before)
  service.onInit('nonsense')
})

test('refused permission is shown and can be granted later; a watch refusing alarms is shown', () => {
  zepp.granted = false
  zepp.refuse = true
  open(billAdd)
  tap('Điện')
  assert.equal(zepp.asked, 1)
  assert.equal(zepp.alarms.size, 0)
  open(main)
  has('Chưa cho phép nhắc giờ')
  zepp.refuse = false
  tap('Cho phép')
  assert.ok(zepp.alarms.size > 0)
  has('Đã trả 0/1')
  zepp.alarms.clear()
  zepp.maxAlarms = 1
  open(bill, '0')
  tap('+')
  open(bills)
  has('Đồng hồ không đặt được nhắc')
  zepp.maxAlarms = Infinity
  open(main) // opening the app repairs them
  open(bills)
  hasNot('Đồng hồ không đặt được nhắc')
})

test('up to 8 bills, each kind once', () => {
  for (let i = 0; i < 8; i++) {
    open(billAdd)
    zepp.widgets.find((w) => w.type === 'BUTTON').click_func()
  }
  assert.equal(cfg().bills.length, 8)
  assert.ok(zepp.alarms.size <= 16)
  open(billAdd)
  has('Đã có đủ 8 loại')
  open(bills)
  hasNot('Thêm hoá đơn')
})

test('day list: delete with two taps, browse days', () => {
  log(0, ['20k'])
  mock.timers.tick(5 * MIN)
  log(2, ['20k'])
  open(list)
  has('Hôm nay', '40.000đ · 2 khoản', '10:05')
  taps('tap_item')[0].click_func()
  has('Chạm lần nữa để xoá')
  taps('tap_item')[0].click_func()
  has('20.000đ · 1 khoản')
  assert.deepEqual(month12(), [[22, 600, 0, 20000]])
  hasNot('Sau')
  tap('Trước')
  has('Hôm qua', 'Không có khoản nào', 'Sau')
})

test('trend bars open a month; months older than 13 are removed', () => {
  zepp.disk['v1.m.2025-11'] = JSON.stringify([[3, 600, 0, 1000]])
  zepp.disk['v1.m.2025-12'] = JSON.stringify([[3, 600, 0, 1000]])
  zepp.disk['v1.m.2026-10'] = JSON.stringify([[3, 600, 3, 2500000], [4, 600, 0, 45000]])
  log(0, ['20k'])
  assert.ok(!('v1.m.2025-11' in zepp.disk))
  assert.ok('v1.m.2025-12' in zepp.disk)
  open(main)
  has('2,54tr', 'T10')
  taps('tap_col')[3].click_func()
  assert.deepEqual(zepp.pushed, { url: 'page/month', params: '2026-10' })
  open(month, '2026-10')
  has('Tháng 10/2026', '2.545.000đ', '2,5tr', '45k')
  tap('Sau')
  tap('Sau')
  has('Tháng 12/2026')
  hasNot('Sau')
  for (let i = 0; i < 12; i++) tap('Trước')
  has('Tháng 12/2025')
  hasNot('Trước')
})

test('broken saved data opens without errors', () => {
  zepp.disk = { 'v1.cfg': '{"bills":[{"k":"x"}],"budget":"lots"', 'v1.m.2026-12': '[[1,2', 'v1.alarms': 'null' }
  open(main)
  has('0đ')
  open(swipe)
  open(bills)
  open(list)
  open(amount, 'garbage')
  has('Khác')
})

test('everything stays inside the rounded screen and buttons are easy to hit', () => {
  const R = 86
  for (const [name, ops] of Object.entries(samples())) {
    // Free scrolling pages are checked over their whole height.
    const H = Math.max(450, ...ops.map((op) => op.y + (op.h || 0)))
    for (const op of ops) {
      if (op.type === 'image' && op.src === 'glow') continue // the glass cuts its corners
      if (op.src === 'tap_full') continue
      const what = `${name}: ${op.type} ${op.text ?? op.src ?? ''} at y=${op.y}`
      const edge = Math.min(op.y, H - op.y - op.h)
      assert.ok(edge >= 0, what)
      const inset = edge >= R ? 0 : R - Math.sqrt(R * R - (R - edge) ** 2)
      assert.ok(op.x >= inset && 390 - op.x - op.w >= inset, what)
      if (op.action) assert.ok(op.h >= 60, what)
      if (op.type === 'text') assert.ok(op.size >= 17, what)
      if (op.src) assert.ok(existsSync(new URL(`../assets/390x450-amazfit-bip-6/${op.src}.png`, import.meta.url)), what)
    }
    const actions = ops.filter((op) => op.action && op.src !== 'tap_full')
    actions.forEach((a, i) => actions.slice(i + 1).forEach((b) => assert.ok(
      a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${name}: overlapping taps`)))
  }
})

test('app.json points at files that exist', () => {
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url)))
  assert.equal(app.app.appId, 27107)
  const { module } = app.targets['390x450-amazfit-bip-6']
  const files = [...module.page.pages, ...module['app-service'].services, ...module['secondary-widget'].widgets.map((w) => w.path)]
  files.forEach((f) => assert.ok(existsSync(new URL(`../${f}.js`, import.meta.url)), f))
  for (const f of ['icon.png', 'preview_en-US.png', 'fonts/Medium.ttf', 'fonts/Bold.ttf']) {
    assert.ok(existsSync(new URL(`../assets/390x450-amazfit-bip-6/${f}`, import.meta.url)), f)
  }
})
