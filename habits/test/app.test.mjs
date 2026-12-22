// Runs the real pages, widget and service against stubbed @zos modules.
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { loadEntry, reset, zepp } from './zepp-stubs.mjs'
import { samples } from '../tools/samples.mjs'

const main = await loadEntry('Page', 'page/index')
const habitPage = await loadEntry('Page', 'page/habit')
const manage = await loadEntry('Page', 'page/manage')
const reminder = await loadEntry('Page', 'page/reminder')
const book = await loadEntry('Page', 'page/book')
const swipe = await loadEntry('SecondaryWidget', 'secondary-widget/index')
const service = await loadEntry('AppService', 'app-service/remind')

const MIN = 60000

function open(page, params) {
  zepp.widgets = []
  if (page.onInit) page.onInit(params)
  page.build()
}
const shown = () => zepp.widgets.filter((w) => w.text !== undefined).map((w) => w.text)
const has = (...texts) => texts.forEach((t) => assert.ok(shown().includes(t), `"${t}" not in ${shown().join(' | ')}`))
const lacks = (t) => assert.ok(!shown().includes(t), `"${t}" is shown`)
const button = (label) => {
  const b = zepp.widgets.find((w) => w.type === 'BUTTON' && w.text === label)
  assert.ok(b, `no button "${label}"`)
  return b
}
const press = (label) => button(label).click_func()
// Invisible tap areas: the n-th one with this image.
const taps = (src) => zepp.widgets.filter((w) => w.type === 'BUTTON' && w.normal_src === `${src}.png`)
// The stepper buttons below a label (the first "+" after it).
const step = (label, sign) => {
  const at = zepp.widgets.find((w) => w.text === label)
  assert.ok(at, `no "${label}"`)
  const b = zepp.widgets.find((w) => w.type === 'BUTTON' && w.text === sign && Math.abs(w.y - at.y) < 10)
  assert.ok(b, `no ${sign} by "${label}"`)
  b.click_func()
}
const saved = () => JSON.parse(zepp.disk['habits.v1'])

test.beforeEach(() => {
  reset()
  mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: new Date(2026, 11, 22, 9, 0).getTime() })
})
test.afterEach(() => { main.onDestroy(); swipe.onDestroy(); mock.timers.reset() })

function chooseHabits(...names) {
  open(manage)
  assert.equal(zepp.scroll, 'free')
  for (const name of names) {
    const i = zepp.widgets.filter((w) => w.text !== undefined).findIndex((w) => w.text === name)
    assert.ok(i >= 0, name)
    const label = zepp.widgets.find((w) => w.text === name)
    taps('tap_item').find((t) => t.y <= label.y && label.y < t.y + t.h).click_func()
  }
}

test('choose habits, tick them from the main page, see them everywhere', () => {
  open(main)
  has('Hôm nay', 'Chọn tối đa 5 thói quen từ danh sách có sẵn.')
  taps('tap_wide')[0].click_func()
  assert.equal(zepp.pushed.url, 'page/manage')
  chooseHabits('Đọc sách', 'Tập thể dục', 'Học tiếng Anh', 'Đi bộ', 'Uống nước', 'Thiền')
  has('Đủ 5/5 · bỏ bớt để đổi')
  assert.deepEqual(saved().active.map((a) => a.id), ['read', 'exercise', 'english', 'walk', 'water'])

  open(main)
  has('T3 22/12 · xong 0/5', 'Đọc sách', 'Thể dục', '0/20 trang', 'chưa xong', 'Uống nước')
  assert.equal(zepp.swiper.count, 3)
  const tiles = () => [...taps('tap_tile'), ...taps('tap_wide')]
  assert.equal(tiles().length, 5) // no "Thêm" with five
  tiles()[0].click_func() // read +5
  tiles()[1].click_func() // exercise done
  has('5/20 trang', 'xong', 'T3 22/12 · xong 1/5')
  const before = zepp.widgets.length
  tiles()[0].click_func()
  has('10/20 trang')
  assert.equal(zepp.widgets.length, before)

  // The week screen opens the detail of a habit.
  taps('tap_row')[0].click_func()
  assert.deepEqual(zepp.pushed, { url: 'page/habit', params: 'read' })
  const mainWidgets = zepp.widgets
  open(habitPage, 'read')
  has('Đọc sách', 'ngày liên tiếp', 'Tháng 12: 0/21 ngày · 0%', 'Đã làm T3 22/12', '10/20 trang')
  step('Đã làm T3 22/12', '+')
  step('Đã làm T3 22/12', '+')
  has('20/20 trang', 'Đạt mục tiêu', 'Tháng 12: 1/22 ngày · 5%')
  step('Mục tiêu mỗi ngày', '+')
  has('20/25 trang', '25 trang')
  press('Hôm qua')
  has('Đã làm T2 21/12', '0/25 trang')
  step('Đã làm T2 21/12', '+')
  assert.deepEqual(saved().log['2026-12-21'].read, [5, 25])
  assert.equal(saved().book.read['2026'], 25)

  // Back on the main page, which was kept alive.
  zepp.widgets = mainWidgets
  main.onResume()
  has('20/25 trang')
})

test('the swipe widget ticks directly and agrees with the app', () => {
  chooseHabits('Thiền', 'Uống nước')
  open(swipe)
  has('Thói quen', 'T3 22/12 · xong 0/2', 'Thiền', '0/8 cốc')
  assert.equal(taps('tap_full').length, 1)
  const full = taps('tap_full')[0]
  assert.ok(zepp.widgets.indexOf(full) < zepp.widgets.indexOf(taps('tap_tile')[0]), 'tiles above the open-app area')
  taps('tap_tile')[0].click_func()
  has('xong', 'T3 22/12 · xong 1/2')
  full.click_func()
  assert.equal(zepp.pushed.url, 'page/index')
  const swipeWidgets = zepp.widgets
  open(main)
  has('T3 22/12 · xong 1/2')
  has('Thêm') // fewer than five: a tile to add more
  taps('tap_tile')[1].click_func() // water
  main.onDestroy()
  zepp.widgets = swipeWidgets
  swipe.onResume()
  has('1/8 cốc')
})

test('a new day empties the tiles while the page stays open', () => {
  chooseHabits('Thiền')
  open(main)
  taps('tap_tile')[0].click_func()
  has('T3 22/12 · xong 1/1')
  mock.timers.tick(15 * 60 * MIN + 30000)
  has('T4 23/12 · xong 0/1')
})

test('reminder: permission, alarms with the app closed, notification only when needed', () => {
  chooseHabits('Đọc sách', 'Đi bộ')
  zepp.granted = false
  zepp.answer = false
  open(reminder)
  has('Nhắc mỗi ngày: tắt')
  press('Nhắc mỗi ngày: tắt')
  assert.equal(zepp.asked, 1)
  has('Nhắc mỗi ngày: tắt', 'Chưa có quyền chuông và thông báo. Bật lại để được hỏi.')
  assert.equal(zepp.alarms.size, 0)
  zepp.answer = true
  press('Nhắc mỗi ngày: tắt')
  has('Nhắc mỗi ngày: bật', 'Nhắc lúc 20:00 nếu còn việc chưa xong, cả khi app đóng.')
  assert.equal(zepp.alarms.size, 14)
  // Taps on the time are gathered, then the alarms are set once.
  step('Giờ', '+')
  step('Phút', '-')
  has('21', '55')
  assert.equal([...zepp.alarms.values()][0].time * 1000, new Date(2026, 11, 22, 20, 0).getTime())
  mock.timers.tick(700)
  const alarms = [...zepp.alarms.values()]
  assert.equal(alarms[0].time * 1000, new Date(2026, 11, 22, 21, 55).getTime())
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url)))
  const { services } = app.targets['390x450-amazfit-bip-6'].module['app-service']
  assert.ok(alarms.every((a) => services.includes(a.url) && a.store && a.param.endsWith(',14')))

  // 21:55, nothing done: a notification, and the chain grows by one.
  mock.timers.setTime(alarms[0].time * 1000)
  zepp.alarms.delete([...zepp.alarms.keys()][0])
  service.onInit(alarms[0].param)
  assert.deepEqual(zepp.sent.at(-1), {
    title: 'Chưa làm thói quen nào', content: 'Đọc sách 0/20, Đi bộ. Vẫn kịp trước khi hết ngày!', actions: [],
  })
  assert.equal(zepp.alarms.size, 14)
  assert.equal([...zepp.alarms.values()].at(-1).time * 1000, new Date(2027, 0, 5, 21, 55).getTime())
  // Next day all done: silent.
  mock.timers.setTime(alarms[1].time * 1000 - 3 * 60 * MIN)
  open(main)
  taps('tap_tile').forEach((t) => t.click_func())
  for (let i = 0; i < 3; i++) taps('tap_tile')[0].click_func()
  has('T4 23/12 · xong 2/2')
  mock.timers.setTime(alarms[1].time * 1000)
  const count = zepp.sent.length
  service.onInit(alarms[1].param)
  assert.equal(zepp.sent.length, count)

  // Turning it off clears everything; a stray alarm then stays silent.
  open(reminder)
  press('Nhắc mỗi ngày: bật')
  assert.equal(zepp.alarms.size, 0)
  service.onInit(alarms[2].param)
  assert.equal(zepp.sent.length, count)
  assert.equal(zepp.alarms.size, 0)
  press('Thử thông báo')
  assert.equal(zepp.sent.at(-1).content, 'Hôm nay đã xong hết. Giỏi lắm!')
})

test('lost alarms are set again when the app opens; a watch that refuses alarms is shown', () => {
  chooseHabits('Thiền')
  open(reminder)
  press('Nhắc mỗi ngày: tắt')
  reminder.onDestroy()
  zepp.alarms.clear()
  open(main)
  assert.equal(zepp.alarms.size, 14)
  zepp.maxAlarms = 5
  zepp.alarms.clear()
  open(main)
  assert.equal(zepp.alarms.size, 5)
  assert.ok([...zepp.alarms.values()].every((a) => a.param.endsWith(',5')))
  zepp.maxAlarms = 0
  zepp.alarms.clear()
  open(main)
  has('lỗi')
  open(reminder)
  has('Đồng hồ không đặt được chuông. Thử tắt rồi bật lại.')
})

test('yearly reading goal', () => {
  chooseHabits('Đọc sách')
  open(book)
  assert.equal(zepp.swiper.count, 2)
  has('Sách năm 2026', '0/12', 'Xong 1 cuốn')
  press('Xong 1 cuốn')
  press('Xong 1 cuốn')
  has('2/12')
  press('-')
  has('1/12')
  step('Mỗi năm', '+')
  step('Mỗi cuốn khoảng', '-')
  has('13 cuốn', '200 trang', '= 2600 trang/năm', '1/13')
})

test('old or broken data on the watch opens', () => {
  zepp.disk['habits.v1'] = '{"active":[{"id":"walk"},{"id":"gone"}],"log":{"2026-12-22":{"walk":1}},"reminder":7}'
  open(main)
  has('T3 22/12 · xong 1/1', 'Đi bộ')
  zepp.disk['habits.v1'] = 'not json'
  open(main)
  has('Chọn tối đa 5 thói quen từ danh sách có sẵn.')
  open(swipe)
  has('Chạm để mở app và chọn tối đa 5 thói quen.')
  service.onInit('garbage')
  assert.equal(zepp.sent.length, 0)
})

test('everything stays inside the rounded screen and buttons are easy to hit', () => {
  const R = 86
  for (const [name, ops] of Object.entries(samples())) {
    const scrolls = name.startsWith('manage')
    for (const op of ops) {
      if (op.type === 'image' && op.src === 'glow') continue // the glass cuts its corners
      if (op.src === 'tap_full') continue
      const what = `${name}: ${op.type} ${op.text ?? op.src ?? ''} at y=${op.y}`
      const edge = scrolls ? op.y : Math.min(op.y, 450 - op.y - op.h)
      assert.ok(edge >= 0, what)
      const inset = edge >= R ? 0 : R - Math.sqrt(R * R - (R - edge) ** 2)
      assert.ok(op.x >= inset && 390 - op.x - op.w >= inset, what)
      if (op.action) assert.ok(op.h >= 60, what)
      for (const src of op.type === 'image' ? [op.src] : op.type === 'tap' ? [op.src, `${op.src}_press`] : []) {
        assert.ok(existsSync(new URL(`../assets/390x450-amazfit-bip-6/${src}.png`, import.meta.url)), `${what}: missing ${src}`)
      }
    }
    const actions = ops.filter((op) => op.action && op.src !== 'tap_full')
    actions.forEach((a, i) => actions.slice(i + 1).forEach((b) => assert.ok(
      a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${name}: overlapping taps`)))
  }
})

test('app.json points at files that exist', () => {
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url)))
  assert.equal(app.app.appId, 27106)
  const { module } = app.targets['390x450-amazfit-bip-6']
  const files = [...module.page.pages, ...module['app-service'].services, ...module['secondary-widget'].widgets.map((w) => w.path)]
  files.forEach((f) => assert.ok(existsSync(new URL(`../${f}.js`, import.meta.url)), f))
  for (const f of ['icon.png', 'preview_en-US.png', 'fonts/Medium.ttf', 'fonts/Bold.ttf']) {
    assert.ok(existsSync(new URL(`../assets/390x450-amazfit-bip-6/${f}`, import.meta.url)), f)
  }
})
