// Runs the real pages, widget and service against stubbed @zos modules.
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { loadEntry, reset, zepp } from './zepp-stubs.mjs'
import { samples } from '../tools/samples.mjs'

const MIN = 60000
const main = await loadEntry('Page', 'page/index')
const remind = await loadEntry('Page', 'page/remind')
const swipe = await loadEntry('SecondaryWidget', 'secondary-widget/index')
const service = await loadEntry('AppService', 'app-service/remind')

function open(page) {
  zepp.widgets = []
  page.build()
}
const shown = () => zepp.widgets.filter((w) => w.text !== undefined).map((w) => w.text)
const has = (...texts) => texts.forEach((t) => assert.ok(shown().includes(t), `"${t}" not in ${shown().join(' | ')}`))
const lacks = (t) => assert.ok(!shown().includes(t), `"${t}" shown`)
const tap = (text, nth = 0) => {
  const button = zepp.widgets.filter((w) => w.type === 'BUTTON' && w.text === text)[nth]
  assert.ok(button, `no button "${text}"`)
  button.click_func()
}
const tapImage = (src, nth = 0) => zepp.widgets.filter((w) => w.normal_src === `${src}.png`)[nth].click_func()
const saved = () => JSON.parse(zepp.disk['state.v1'])

test.beforeEach(() => {
  reset()
  mock.timers.enable({ apis: ['Date'], now: new Date(2026, 11, 22, 9, 0).getTime() })
})
test.afterEach(() => mock.timers.reset())

test('study: reveal, grade; deck files are read once, then cards come from storage', () => {
  open(main)
  has('Thẻ mới', 'deploy', 'còn 0 ôn · 10 mới', 'Xem nghĩa')
  const ALL = ['decks/it.txt', 'decks/meet.txt', 'decks/daily.txt', 'decks/phrasal.txt']
  assert.deepEqual(zepp.reads, ALL)
  lacks('triển khai (lên server)')
  tapImage('tap_card')
  has('triển khai (lên server)', 'We deploy to production every Friday.', 'Nhớ · 1 ngày', 'Chưa nhớ')
  tap('Nhớ · 1 ngày')
  has('còn 0 ôn · 9 mới')
  assert.deepEqual(zepp.reads, ALL)
  tap('Xem nghĩa')
  tap('Chưa nhớ')
  has('còn 1 ôn · 8 mới')
  assert.deepEqual(saved().days['2026-12-22'], [2, 1, 1])
})

test('widget and page share the queue; a stale tap is dropped', () => {
  open(main) // the page copies the decks the widget reads
  const reads = zepp.reads.length
  open(swipe)
  assert.equal(zepp.reads.length, reads) // the widget never opens a file
  has('Từ của lúc này', 'deploy')
  tap('Xem nghĩa')
  const widgetWidgets = zepp.widgets
  open(main)
  tap('Xem nghĩa')
  tap('Nhớ · 1 ngày')
  zepp.widgets = widgetWidgets
  tap('Nhớ · 1 ngày') // the widget still shows deploy, already answered on the page
  assert.equal(saved().seq, 1)
  has('Từ của lúc này')
  swipe.onResume()
  lacks('deploy')
  tap('Xem nghĩa')
  tap('Chưa nhớ')
  assert.equal(saved().seq, 2)
  // A tap anywhere else opens the app.
  tapImage('tap_full')
  assert.deepEqual(zepp.pushed, { url: 'page/index' })
})

test('decks on and off, daily limit, and the screen is kept', () => {
  open(main)
  assert.equal(zepp.swiper.count, 4)
  zepp.swiper.modeParams.on_page(2)
  tapImage('tap_row', 0)
  assert.deepEqual(saved().cfg.decks, ['meet', 'daily', 'phrasal'])
  lacks('deploy')
  for (let i = 1; i < 4; i++) tapImage('tap_row', i)
  has('Chưa bật bộ từ nào')
  tapImage('tap_row', 0)
  has('deploy')
  tap('+')
  assert.equal(saved().cfg.perDay, 15)
  has('15 thẻ', 'còn 0 ôn · 15 mới')
  open(main)
  assert.equal(zepp.index, 2)
})

test('reminder: permission asked, alarm set, service notifies and sets the next one', () => {
  zepp.granted = false
  open(main)
  tapImage('tap_row', 4) // after the four deck rows
  assert.deepEqual(zepp.pushed, { url: 'page/remind' })
  open(remind)
  has('Đang tắt', '20', '00')
  tap('Đang tắt')
  assert.ok(zepp.pending, 'permission asked')
  zepp.pending()
  has('Đang bật', 'Sẽ nhắc lúc 20:00 nếu còn thẻ cần học.')
  const [alarm] = zepp.alarms.values()
  assert.equal(alarm.url, 'app-service/remind')
  assert.ok(alarm.store)
  assert.equal(alarm.time * 1000, new Date(2026, 11, 22, 20, 0).getTime())
  tap('+', 0)
  tap('-', 1)
  has('21', '45')
  assert.equal(zepp.alarms.size, 1)
  assert.equal([...zepp.alarms.values()][0].time * 1000, new Date(2026, 11, 22, 21, 45).getTime())
  // The service is listed in app.json and works with the app closed.
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url)))
  assert.ok(app.targets['390x450-amazfit-bip-6'].module['app-service'].services.includes(alarm.url))
  mock.timers.tick(12 * 60 * MIN + 45 * MIN)
  service.onInit('remind')
  assert.deepEqual(zepp.sent.map((n) => n.content), ['Hôm nay: 10 thẻ mới.'])
  assert.ok(Array.isArray(zepp.sent[0].actions))
  assert.equal(zepp.alarms.size, 1)
  assert.equal([...zepp.alarms.values()][0].time * 1000, new Date(2026, 11, 23, 21, 45).getTime())
  open(remind)
  tap('Đang bật')
  assert.equal(zepp.alarms.size, 0)
  has('Đang tắt')
})

test('reminder refused or impossible is shown, nothing to do means no notification', () => {
  zepp.granted = false
  zepp.answer = [2, 0]
  open(remind)
  tap('Đang tắt')
  zepp.pending()
  has('Đang bật', 'Chưa có quyền chuông và thông báo. Tắt rồi bật lại để hỏi lại.')
  assert.equal(zepp.alarms.size, 0)
  assert.equal(saved().alarm, 'denied')
  tap('Đang bật')
  zepp.askResult = 1
  tap('Đang tắt')
  assert.equal(saved().alarm, 'denied')
  open(main)
  zepp.swiper.modeParams.on_page(3)
  has('chưa có quyền')
  // Allowed later in the system settings: opening the app sets the alarm.
  zepp.granted = true
  open(main)
  assert.equal(zepp.alarms.size, 1)
  assert.equal(saved().alarm, 'ok')
  tap('-')
  tap('-')
  zepp.sent = []
  service.onInit('remind')
  assert.equal(zepp.sent.length, 0)
  assert.equal(zepp.alarms.size, 1)
})

test('the service survives storage it cannot read', () => {
  zepp.failStorage = true
  service.onInit('remind')
  assert.equal(zepp.sent[0].content, 'Đến giờ ôn từ vựng.')
})

test('a missing deck file shows a message, not a crash', () => {
  zepp.disk['state.v1'] = JSON.stringify({ cards: { 'it:999': [1, 1, 1] } })
  open(main)
  assert.ok(shown().length > 0)
})

test('everything stays inside the rounded screen and buttons are easy to hit', () => {
  const R = 86
  for (const [name, ops] of Object.entries(samples())) {
    for (const op of ops) {
      if (op.type === 'image' && op.src === 'glow') continue // the glass cuts its corners
      if (op.src === 'tap_full') continue
      const what = `${name}: ${op.type} ${op.text ?? op.src ?? ''} at y=${op.y}`
      const edge = Math.min(op.y, 450 - op.y - op.h)
      assert.ok(edge >= 0, what)
      const inset = edge >= R ? 0 : R - Math.sqrt(R * R - (R - edge) ** 2)
      assert.ok(op.x >= inset && 390 - op.x - op.w >= inset, what)
      if (op.action) assert.ok(op.h >= 60, what)
      if (op.type === 'image' || op.type === 'tap') {
        assert.ok(existsSync(new URL(`../assets/390x450-amazfit-bip-6/${op.src}.png`, import.meta.url)), `${what} missing`)
      }
    }
    // The full-screen tap of the widget lies under its buttons on purpose.
    const taps = ops.filter((op) => op.action && op.src !== 'tap_full')
    taps.forEach((a, i) => taps.slice(i + 1).forEach((b) => assert.ok(
      a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${name}: overlapping taps`)))
  }
})

test('app.json points at files that exist', () => {
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url)))
  assert.equal(app.app.appId, 27114)
  const { module } = app.targets['390x450-amazfit-bip-6']
  const files = [...module.page.pages, ...module['app-service'].services, ...module['secondary-widget'].widgets.map((w) => w.path)]
  files.forEach((f) => assert.ok(existsSync(new URL(`../${f}.js`, import.meta.url)), f))
  for (const f of ['icon.png', 'preview_en-US.png', 'fonts/Medium.ttf', 'fonts/Bold.ttf']) {
    assert.ok(existsSync(new URL(`../assets/390x450-amazfit-bip-6/${f}`, import.meta.url)), f)
  }
})
