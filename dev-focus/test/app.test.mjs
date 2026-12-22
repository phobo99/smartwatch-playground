// Runs the real pages, widget and service against stubbed @zos modules.
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { loadEntry, reset, zepp } from './zepp-stubs.mjs'
import { samples } from '../tools/samples.mjs'
import { CHAIN, MIN } from '../utils/pomodoro.js'

const main = await loadEntry('Page', 'page/index')
const labelPage = await loadEntry('Page', 'page/label')
const dayPage = await loadEntry('Page', 'page/day')
const settings = await loadEntry('Page', 'page/settings')
const swipe = await loadEntry('SecondaryWidget', 'secondary-widget/index')
const service = await loadEntry('AppService', 'app-service/phase-end')

function open(page, params) {
  zepp.widgets = []
  if (page.onInit) page.onInit(params)
  page.build()
}
const shown = () => zepp.widgets.filter((w) => w.text !== undefined).map((w) => w.text)
// The timer draws one text per digit.
const clock = () => zepp.widgets.filter((w) => w.type === 'TEXT' && w.y === 96).map((w) => w.text).join('')
const has = (...texts) => texts.forEach((t) => assert.ok(shown().includes(t) || clock() === t, `"${t}" not in ${shown().join(' | ')}`))
const tap = (text) => {
  const button = zepp.widgets.find((w) => w.type === 'BUTTON' && w.text === text)
  assert.ok(button, `no button "${text}"`)
  button.click_func()
}
const saved = () => JSON.parse(zepp.disk.state)

test.beforeEach(() => {
  reset()
  mock.timers.enable({ apis: ['setInterval', 'Date'], now: new Date(2026, 11, 21, 9, 0).getTime() })
})
test.afterEach(() => { main.onDestroy(); swipe.onDestroy(); mock.timers.reset() })

test('full cycle through the UI, including closing the app', () => {
  open(main)
  has('50:00', 'Bắt đầu', '0/8 phiên')
  assert.equal(zepp.relaunch, false)
  tap('Bắt đầu')
  has('đến 09:50', 'Dừng', '+5 phút', 'Bỏ qua')
  assert.equal(zepp.alarms.size, 2)
  assert.equal(zepp.relaunch, true)
  mock.timers.tick(10 * MIN)
  has('40:00')
  tap('+5 phút')
  has('45:00', 'đến 09:55')
  assert.equal([...zepp.alarms.values()][0].time * 1000, new Date(2026, 11, 21, 9, 55).getTime())
  tap('Dừng')
  assert.equal(zepp.alarms.size, 0)
  assert.equal(zepp.relaunch, false)
  tap('Tiếp')
  main.onDestroy()
  mock.timers.tick(50 * MIN)
  open(main)
  has('Giải lao', '05:00', '1/8 phiên', '55 phút')
  tap('Bỏ qua')
  has('Bắt đầu', 'phiên 2/4')
  assert.equal(zepp.alarms.size, 0)
})

test('phases roll over while the page stays open, and updates happen in place', () => {
  open(main)
  tap('Bắt đầu')
  const before = [...zepp.widgets]
  mock.timers.tick(3 * MIN)
  assert.ok(before.every((w, i) => w === zepp.widgets[i]))
  mock.timers.tick(47 * MIN)
  has('Giải lao', '1/8 phiên')
  mock.timers.tick(10 * MIN)
  has('Bắt đầu')
})

test('page, settings and widget see what the others saved', () => {
  open(swipe)
  tap('Bắt đầu')
  assert.equal(zepp.relaunch, false) // only the page may reopen itself
  const swipeWidgets = zepp.widgets
  mock.timers.tick(10 * MIN)
  open(main)
  has('40:00')
  tap('Dừng')
  main.onDestroy()
  zepp.widgets = swipeWidgets
  swipe.onResume()
  has('Tiếp', '40:00')
  open(settings, 'goal')
  tap('+')
  has('9 phiên')
  zepp.widgets = swipeWidgets // redrawn since, so build it again
  open(swipe)
  has('0/9 phiên', '40:00')
})

test('a tap on an outdated screen is dropped', () => {
  open(main)
  tap('Bắt đầu')
  const old = zepp.widgets
  main.onDestroy()
  open(swipe)
  tap('Dừng')
  const state = zepp.disk.state
  zepp.widgets = old
  tap('Bỏ qua')
  assert.deepEqual([saved().status, saved().phase], ['paused', 'work'])
  assert.equal(zepp.disk.state, state)
  has('Tiếp')
})

test('changing settings during work keeps the phase and replans the alarms', () => {
  open(main)
  tap('Bắt đầu')
  main.onDestroy()
  mock.timers.tick(10 * MIN)
  const { end } = saved()
  open(settings, 'time')
  assert.equal(zepp.swiper.count, 2)
  tap('25/5/15 phút')
  assert.equal(saved().end, end)
  assert.deepEqual([...zepp.alarms.values()].map((a) => a.time * 1000), [end, end + 5 * MIN])
  open(settings, 'auto')
  tap('Tự làm tiếp: tắt')
  has('Tự làm tiếp: bật')
  assert.equal(zepp.alarms.size, CHAIN + 1)
  open(settings, 'vibrate')
  tap('Trống')
  tap('Thử thông báo')
  assert.equal(zepp.sent[0].vibrate, 3)
  assert.ok([...zepp.alarms.values()].every((a) => a.param.split(',')[5] === '3'))
})

test('an auto chain: every alarm notifies, and opening the app renews the chain', () => {
  open(settings, 'auto')
  tap('Tự làm tiếp: tắt')
  open(main)
  tap('Bắt đầu')
  main.onDestroy()
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url)))
  const { services } = app.targets['390x450-amazfit-bip-6'].module['app-service']
  for (const a of zepp.alarms.values()) {
    assert.ok(services.includes(a.url) && a.store)
    service.onInit(a.param)
  }
  assert.equal(zepp.sent.length, CHAIN + 1)
  assert.ok(zepp.sent.every((n) => n.title && n.content && Array.isArray(n.actions) && n.vibrate === 5))
  mock.timers.tick(125 * MIN)
  zepp.alarms = new Map([...zepp.alarms].filter(([, a]) => a.time * 1000 > Date.now()))
  open(main)
  has('2/8 phiên', 'phiên 3/4')
  assert.equal(zepp.alarms.size, CHAIN + 1)
  main.onDestroy()
  mock.timers.tick(20 * 60 * MIN)
  open(main)
  has('Bắt đầu')
})

test('a watch that allows few alarms gets a shorter chain; none at all is shown', () => {
  open(settings, 'auto')
  tap('Tự làm tiếp: tắt')
  zepp.maxAlarms = 3
  open(main)
  tap('Bắt đầu')
  assert.equal(zepp.alarms.size, 3)
  assert.equal(saved().chain, 2)
  assert.equal([...zepp.alarms.values()][2].param.split(',')[4], '0')
  tap('Dừng')
  zepp.maxAlarms = 0
  tap('Tiếp')
  has('lỗi đặt chuông')
})

test('granting permission later sets the missing alarms', () => {
  open(main)
  tap('Bắt đầu')
  main.onDestroy()
  zepp.alarms.clear()
  zepp.granted = false
  zepp.maxAlarms = 0
  open(main)
  assert.equal(zepp.alarms.size, 2)
  assert.ok(!shown().includes('lỗi đặt chuông'))
})

test('version 1 data on the watch opens', () => {
  zepp.disk.state = JSON.stringify({ phase: 'work', status: 'running', end: Date.now() + 20 * MIN, left: 0, day: '2026-12-21', count: 2 })
  open(main)
  has('20:00', '2/8 phiên')
  mock.timers.tick(20 * MIN)
  has('Giải lao', '3/8 phiên')
  assert.equal(saved().v, 2)
})

test('label, day details and returning to the same screen', () => {
  open(main)
  tap('# Code')
  assert.equal(zepp.pushed.url, 'page/label')
  const mainWidgets = zepp.widgets
  open(labelPage)
  tap('Họp')
  assert.equal(zepp.backs, 1)
  zepp.widgets = mainWidgets
  main.onResume() // kept alive while the label page was open
  has('# Họp')
  tap('Bắt đầu')
  mock.timers.tick(60 * MIN)
  has('Bắt đầu')
  const bars = zepp.widgets.filter((w) => w.normal_src === 'tap_col.png')
  assert.equal(bars.length, 7)
  bars[6].click_func()
  assert.deepEqual(zepp.pushed, { url: 'page/day', params: '2026-12-21' })
  zepp.swiper.modeParams.on_page(2)
  main.onDestroy()
  open(dayPage, zepp.pushed.params)
  has('Hôm nay', '1 phiên · 50 phút', 'Họp')
  tap('Trước')
  has('CN 20/12', 'Chưa có phiên nào')
  tap('Sau')
  has('Hôm nay')
  open(main)
  assert.equal(zepp.index, 2)
})

test('today resets at midnight while the page is open', () => {
  open(main)
  tap('Bắt đầu')
  mock.timers.tick(60 * MIN)
  has('1/8 phiên')
  mock.timers.tick(14 * 60 * MIN + MIN)
  has('0/8 phiên', 'phiên 1/4')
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
    }
    const taps = ops.filter((op) => op.action)
    taps.forEach((a, i) => taps.slice(i + 1).forEach((b) => assert.ok(
      a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${name}: overlapping taps`)))
  }
})

test('app.json points at files that exist', () => {
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url)))
  const { module } = app.targets['390x450-amazfit-bip-6']
  const files = [...module.page.pages, ...module['app-service'].services, ...module['secondary-widget'].widgets.map((w) => w.path)]
  files.forEach((f) => assert.ok(existsSync(new URL(`../${f}.js`, import.meta.url)), f))
  for (const f of ['icon.png', 'preview_en-US.png']) {
    assert.ok(existsSync(new URL(`../assets/390x450-amazfit-bip-6/${f}`, import.meta.url)))
  }
})

// ---- 3.1: break exercises and 20-20-20 ----

const exercisePage = await loadEntry('Page', 'page/exercise')
const eyeService = await loadEntry('AppService', 'app-service/eye')
const phaseAlarms = () => [...zepp.alarms.values()].filter((a) => a.url === 'app-service/phase-end')
// The exercise countdown, one text per digit.
const secs = () => zepp.widgets.filter((w) => w.type === 'TEXT' && w.y === 140).map((w) => w.text).join('')
const eyeAlarms = () => [...zepp.alarms.values()].filter((a) => a.url === 'app-service/eye')
// Fires the alarms that are due, like the watch does with the app closed.
function fireDue() {
  for (const [id, a] of [...zepp.alarms].sort((x, y) => x[1].time - y[1].time)) {
    if (a.time * 1000 > Date.now()) continue
    zepp.alarms.delete(id)
    ;(a.url === 'app-service/eye' ? eyeService : service).onInit(a.param)
  }
}

test('every break offers an exercise; doing it counts once, skipping does not', () => {
  open(main)
  tap('Bắt đầu')
  const workEnd = service.onInit.bind(null, phaseAlarms()[0].param)
  workEnd()
  assert.match(zepp.sent[0].content, /tập cổ 2 phút/)
  mock.timers.tick(50 * MIN)
  has('Giải lao', 'Tập cổ')
  tap('Tập cổ')
  assert.equal(zepp.pushed.url, 'page/exercise')
  const mainWidgets = zepp.widgets
  open(exercisePage)
  assert.ok(zepp.bright >= 120000)
  has('Cổ · 2 phút', 'bước 1/4', 'Ngồi thẳng, từ từ cúi đầu, cằm về phía ngực.')
  assert.equal(secs(), '30')
  mock.timers.tick(10000)
  assert.equal(secs(), '20')
  tap('Tiếp')
  has('bước 2/4')
  assert.equal(secs(), '30')
  assert.equal(zepp.vibrations, 1)
  mock.timers.tick(30000) // moves on by itself
  has('bước 3/4')
  assert.equal(zepp.vibrations, 2)
  tap('Tiếp')
  tap('Tiếp')
  has('Xong', '1 hôm nay', '1 bài tập tuần này')
  assert.equal(zepp.vibrations, 4)
  tap('Đóng')
  assert.equal(zepp.backs, 1)
  exercisePage.onDestroy()
  // Doing it again in the same break does not count twice.
  open(exercisePage)
  for (let i = 0; i < 4; i++) tap('Tiếp')
  exercisePage.onDestroy()
  assert.deepEqual(saved().moves, { '2026-12-21': 1 })
  zepp.widgets = mainWidgets
  main.onResume()
  has('Đã tập', 'Bài tập hôm nay 1 · tuần 1')
  // Next break: the next area in rotation; skipping leaves it uncounted.
  tap('Bỏ qua')
  tap('Bắt đầu')
  tap('Bỏ qua')
  has('Tập vai')
  tap('Tập vai')
  open(exercisePage)
  has('Vai · 2 phút')
  tap('Bỏ qua')
  exercisePage.onDestroy()
  assert.equal(saved().moves['2026-12-21'], 1)
})

test('exercise settings: off, and only the chosen areas', () => {
  open(settings, 'move')
  for (const area of ['Cổ', 'Vai', 'Cổ tay', 'Lưng trên', 'Mắt']) tap(area)
  has('Đứng, đi lại')
  tap('Đứng, đi lại') // the last area stays on
  assert.equal(saved().cfg.areas, 0b100000)
  open(main)
  tap('Bắt đầu')
  tap('Bỏ qua')
  has('Tập đi lại')
  main.onDestroy()
  open(settings, 'move')
  tap('Bài tập: bật')
  has('Bài tập: tắt')
  open(main)
  tap('Bỏ qua')
  tap('Bắt đầu')
  tap('Bỏ qua')
  has('Giải lao', '# Code')
})

test('20-20-20: off by default, then every 20 minutes of work with the app closed', () => {
  open(main)
  tap('Bắt đầu')
  assert.equal(eyeAlarms().length, 0)
  main.onDestroy()
  open(settings, 'eye')
  tap('Nhắc nhìn xa: tắt')
  has('Nhắc nhìn xa: bật')
  tap('Thử thông báo')
  assert.equal(zepp.sent.pop().title, 'Nhìn xa 6 m trong 20 giây')
  assert.deepEqual(eyeAlarms().map((a) => a.time * 1000), [new Date(2026, 11, 21, 9, 20).getTime()])
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url)))
  assert.ok(app.targets['390x450-amazfit-bip-6'].module['app-service'].services.includes('app-service/eye'))
  for (let m = 0; m < 70; m++) {
    mock.timers.tick(MIN)
    fireDue()
  }
  // 9:20 and 9:40 during work (not 10:00, the end), then the end of work and of the break.
  assert.deepEqual(zepp.sent.map((n) => n.title), ['Nhìn xa 6 m trong 20 giây', 'Nhìn xa 6 m trong 20 giây', 'Xong 50 phút', 'Hết giờ nghỉ'])
  assert.equal(zepp.sent[0].vibrate, 4)
  assert.equal(zepp.alarms.size, 0)
})

test('20-20-20 follows pause, +5 and an auto chain, and stays silent when outdated', () => {
  open(settings, 'eye')
  tap('Nhắc nhìn xa: tắt')
  open(main)
  tap('Bắt đầu')
  mock.timers.tick(15 * MIN)
  tap('Dừng')
  assert.equal(zepp.alarms.size, 0)
  // An alarm the watch could not cancel finds the timer paused: no reminder, no next one.
  eyeService.onInit(`eye,${Math.ceil(Date.now() / 1000)}`)
  assert.equal(zepp.sent.length, 0)
  assert.equal(zepp.alarms.size, 0)
  mock.timers.tick(30 * MIN)
  tap('Tiếp') // 15 minutes of work done: the next reminder is in 5
  assert.equal(eyeAlarms()[0].time * 1000, Date.now() + 5 * MIN)
  main.onDestroy()
  open(settings, 'auto')
  tap('Tự làm tiếp: tắt')
  open(main)
  tap('Bỏ qua')
  // In a break the reminder waits for the next work phase of the chain.
  assert.equal(saved().phase, 'break')
  assert.equal(eyeAlarms()[0].time * 1000, saved().end + 20 * MIN)
  main.onDestroy()
  const start = Date.now()
  for (let m = 0; m < 4 * 60; m++) {
    mock.timers.tick(MIN)
    fireDue()
  }
  // Two reminders in every 50 minutes of work; never two eye alarms at once.
  const eye = zepp.sent.filter((n) => n.title.startsWith('Nhìn xa')).length
  assert.ok(eye >= 6 && eye <= 8, `${eye} reminders`)
  assert.ok(Date.now() - start === 4 * 60 * MIN)
  assert.ok(eyeAlarms().length <= 1)
})

test('20-20-20 never exceeds what the watch allows; phase alarms come first', () => {
  open(settings, 'auto')
  tap('Tự làm tiếp: tắt')
  open(settings, 'eye')
  tap('Nhắc nhìn xa: tắt')
  zepp.maxAlarms = CHAIN + 1
  open(main)
  tap('Bắt đầu')
  // The chain gives up its last phase so the reminder fits.
  assert.equal(zepp.alarms.size, CHAIN + 1)
  assert.equal(eyeAlarms().length, 1)
  assert.equal(phaseAlarms().length, CHAIN)
  assert.equal(phaseAlarms().at(-1).param.split(',')[4], '0')
  tap('Dừng')
  zepp.maxAlarms = 1
  tap('Tiếp')
  assert.deepEqual([phaseAlarms().length, eyeAlarms().length], [1, 0])
  assert.ok(!shown().includes('lỗi đặt chuông'))
  // The service sets the next reminder only when there is room.
  zepp.maxAlarms = 2
  main.onDestroy()
  open(main) // repairs the missing eye alarm
  assert.deepEqual([phaseAlarms().length, eyeAlarms().length], [1, 1])
  for (let m = 0; m < 50; m++) {
    mock.timers.tick(MIN)
    fireDue()
    assert.ok(zepp.alarms.size <= 2)
  }
})

test('3.0 data and alarms still work in 3.1', () => {
  const old = {
    v: 2, phase: 'break', status: 'running', end: Date.now() + 5 * MIN, total: 10 * MIN, left: 0, cycle: 1, chain: 11, at: Date.now(),
    label: 2, noAlarm: false, cfg: { work: 50, break: 10, long: 20, every: 4, goal: 8, autoBreak: true, autoWork: false, vibrate: 5 },
    days: { '2026-12-21': [[530, 50, 2]] }, streak: { last: '2026-12-21', run: 1, best: 1 },
  }
  zepp.disk.state = JSON.stringify(old)
  open(main)
  // No exercise was chosen for a break that began in 3.0.
  has('05:00', '1/8 phiên', '# Họp', 'Bài tập hôm nay 0 · tuần 0')
  service.onInit('work,50,break,10,1,5')
  assert.equal(zepp.sent[0].content, 'Đứng dậy, vươn vai, uống nước. Nghỉ 10 phút.')
  zepp.disk.state = JSON.stringify({ ...old, moves: 'x', routine: 99, breakNo: -3, cfg: { ...old.cfg, areas: 0, eye: 'yes' } })
  main.onDestroy()
  open(main)
  has('05:00', 'Bài tập hôm nay 0 · tuần 0')
  open(settings, 'move')
  has('Bài tập: bật', 'chọn ít nhất 1 vùng')
  open(settings, 'eye')
  has('Nhắc nhìn xa: tắt')
})
