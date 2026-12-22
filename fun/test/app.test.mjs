// Runs the real pages and the swipe widget against stubbed @zos modules.
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { loadEntry, reset, zepp } from './zepp-stubs.mjs'
import { samples } from '../tools/samples.mjs'
import { choicesOf } from '../utils/quiz.js'
import { DISHES } from '../utils/random.js'
import { parse } from '../utils/state.js'

const menu = await loadEntry('Page', 'page/index')
const list = await loadEntry('Page', 'page/countdowns')
const detail = await loadEntry('Page', 'page/countdown')
const add = await loadEntry('Page', 'page/add')
const date = await loadEntry('Page', 'page/date')
const lunch = await loadEntry('Page', 'page/lunch')
const dishes = await loadEntry('Page', 'page/dishes')
const random = await loadEntry('Page', 'page/random')
const quiz = await loadEntry('Page', 'page/quiz')
const widget = await loadEntry('SecondaryWidget', 'secondary-widget/index')
const pages = [menu, list, detail, add, date, lunch, dishes, random, quiz, widget]

function open(page, params) {
  zepp.widgets = []
  if (page.onInit) page.onInit(params)
  page.build()
}
const shown = () => zepp.widgets.filter((w) => w.text !== undefined).map((w) => w.text)
// Digits are drawn one per box, so also look at all texts joined.
const has = (...texts) => texts.forEach((t) =>
  assert.ok(shown().includes(t) || shown().join('').includes(t), `"${t}" not in ${shown().join(' | ')}`))
const lacks = (t) => assert.ok(!shown().includes(t), `"${t}" is shown`)
const tap = (text, nth = 0) => {
  const buttons = zepp.widgets.filter((w) => w.type === 'BUTTON' && w.text === text)
  assert.ok(buttons[nth], `no button "${text}" in ${shown().join(' | ')}`)
  buttons[nth].click_func()
}
const tapArea = (src, nth = 0) => zepp.widgets.filter((w) => w.normal_src === `${src}.png`)[nth].click_func()
const saved = () => parse(zepp.disk['fun.v1'] || '')

test.beforeEach(() => {
  reset()
  mock.timers.enable({ apis: ['setInterval', 'Date'], now: new Date(2026, 11, 22, 15, 20).getTime() })
})
test.afterEach(() => {
  pages.forEach((p) => p.onDestroy && p.onDestroy())
  mock.timers.reset()
})

test('menu opens the four parts and shows their state', () => {
  open(menu)
  has('Vui', 'Đếm ngược', 'còn 2 ngày', 'Ăn gì?', '16 món', 'Ngẫu nhiên', 'Đố vui', 'câu mới')
  assert.equal(saved().quiz.day, '2026-12-22') // today's question is drawn once
  const urls = [0, 1, 2, 3].map((i) => { tapArea('tap_tile', i); return zepp.pushed.url })
  assert.deepEqual(urls, ['page/countdowns', 'page/lunch', 'page/random', 'page/quiz'])
})

test('countdowns: list, detail ticking, delete with confirmation', () => {
  open(list)
  assert.equal(zepp.scroll.mode, 'free')
  has('Giáng sinh', '2 ngày 8 giờ', 'Năm mới', 'Tết', '45 ngày 8 giờ', '+ Thêm')
  tapArea('tap_row', 0)
  assert.deepEqual(zepp.pushed, { url: 'page/countdown', params: '2' })
  open(detail, zepp.pushed.params)
  has('Giáng sinh', 'Thứ sáu, 25/12/2026', '2', '08:40:00')
  const before = [...zepp.widgets]
  mock.timers.tick(1000)
  has('08:39:59')
  assert.ok(before.every((w, i) => w === zepp.widgets[i])) // updated in place
  tap('Xoá')
  assert.equal(saved().countdowns.length, 3)
  tap('Chạm lần nữa để xoá')
  assert.equal(zepp.backs, 1)
  assert.deepEqual(saved().countdowns.map((i) => i.kind), ['tet', 'newyear'])
  open(list)
  lacks('Giáng sinh')
})

test('adding a holiday back and a custom date', () => {
  open(list)
  tap('+ Thêm')
  open(add)
  lacks('Tết') // all holidays are there
  tap('Sinh nhật')
  assert.deepEqual(zepp.pushed, { url: 'page/date', params: 'Sinh nhật' })
  open(date, 'Sinh nhật')
  has('Sinh nhật', '29', '12', '2026', 'Hằng năm: bật', 'Thứ ba · còn 7 ngày')
  tap('-', 0)
  tap('-', 1) // month 11: already over this year, but yearly
  has('28', '11', 'Chủ nhật · còn 341 ngày')
  tap('Hằng năm: bật')
  has('Ngày này đã qua')
  lacks('Lưu')
  tap('+', 2)
  tap('Lưu')
  assert.equal(zepp.backs, 1)
  assert.deepEqual(saved().countdowns.at(-1), { id: 4, kind: 'custom', name: 'Sinh nhật', y: 2027, m: 11, d: 28, yearly: false })
  add.onResume() // back on the names page after saving: it closes too
  assert.equal(zepp.backs, 2)
  open(detail, '1')
  tap('Xoá')
  tap('Chạm lần nữa để xoá')
  open(add)
  tap('Tết')
  assert.equal(saved().countdowns.at(-1).kind, 'tet')
  open(list)
  has('Sinh nhật', '340 ngày')
})

test('lunch: a short animation, a vibration, and the dish is remembered', () => {
  open(lunch)
  has('Trưa nay ăn gì?', '?', 'lắc tay để đổi món', 'Danh sách · 16/16')
  tap('Chọn món')
  mock.timers.tick(300)
  assert.equal(zepp.buzzes, 0)
  mock.timers.tick(500)
  assert.equal(zepp.buzzes, 1)
  const first = saved().dish
  assert.ok(DISHES.includes(first))
  has(first, 'Đổi món')
  zepp.sensor.shake(0, 0, 981)
  zepp.sensor.shake(0, 0, 2600)
  zepp.sensor.shake(0, 0, 981)
  zepp.sensor.shake(0, 0, 2600)
  mock.timers.tick(800)
  assert.equal(zepp.buzzes, 2)
  assert.notEqual(saved().dish, first)
  lunch.onDestroy()
  assert.equal(zepp.sensor.on, false)
})

test('the dish list toggles and keeps one dish', () => {
  open(dishes)
  DISHES.slice(0, -1).forEach((d) => tap(d))
  has('1/16 món đang bật')
  tap(DISHES.at(-1))
  has('1/16 món đang bật')
  open(lunch)
  tap('Chọn món')
  mock.timers.tick(1000)
  assert.equal(saved().dish, DISHES.at(-1))
})

test('random: four screens, steppers, and a shake rolls the visible one', () => {
  zepp.hasSensor = false
  open(random)
  assert.deepEqual([zepp.scroll.mode, zepp.scroll.options.count], ['swiper', 4])
  lacks('hoặc lắc tay') // no sensor, no hint
  tap('+', 0)
  has('5 người')
  tap('Chọn người')
  mock.timers.tick(1000)
  has('Người số', 'trả tiền nhé!')
  tap('Tung')
  mock.timers.tick(1000)
  assert.ok(shown().includes('Ngửa') || shown().includes('Sấp'))
  assert.equal(zepp.buzzes, 2)
  random.onDestroy()

  zepp.hasSensor = true
  open(random)
  has('hoặc lắc tay')
  zepp.scroll.options.modeParams.on_page(3)
  tap('+', 3) // "to" stepper: 100 -> 200
  has('200')
  for (const z of [981, 3000, 981, 3000]) zepp.sensor.shake(0, 0, z)
  mock.timers.tick(1000)
  const n = Number(zepp.widgets.filter((w) => w.type === 'TEXT' && w.y >= 3 * 450 + 200 && w.y < 3 * 450 + 320).map((w) => w.text).join(''))
  assert.ok(n >= 1 && n <= 200, `${n}`)
  assert.deepEqual(saved().range, { from: 1, to: 200 })
})

test('quiz: answer once, keep the streak, a new question tomorrow', () => {
  open(quiz)
  const first = saved().quiz
  const c = choicesOf(first.id)
  has(c.question, 'chuỗi 0 ngày')
  tap(c.answers[c.right])
  assert.equal(zepp.buzzes, 1)
  has('Đúng rồi!', 'Chuỗi 1 ngày liền')
  assert.ok(!zepp.widgets.some((w) => w.type === 'BUTTON')) // answered: nothing to tap
  open(widget)
  has('Đã trả lời đúng', 'chuỗi 1 ngày')
  mock.timers.tick(24 * 3600000)
  widget.onResume()
  has('Câu hôm nay đang chờ', 'chuỗi 1 ngày')
  open(quiz)
  const second = saved().quiz
  assert.notEqual(second.id, first.id)
  const d = choicesOf(second.id)
  tap(d.answers[(d.right + 1) % 4])
  has('Chưa đúng', 'chuỗi 0 ngày')
  assert.deepEqual([saved().quiz.best, saved().quiz.answered, saved().quiz.correct], [1, 2, 1])
})

test('an answer tapped after midnight is not counted for the new question', () => {
  open(quiz)
  const old = saved().quiz
  mock.timers.tick(9 * 3600000)
  tap(choicesOf(old.id).answers[0])
  assert.equal(saved().quiz.answered, 0)
  assert.notEqual(saved().quiz.id, old.id)
  has(choicesOf(saved().quiz.id).question)
})

test('the swipe widget shows the nearest countdown and opens the app', () => {
  open(widget)
  has('Giáng sinh', '2', 'ngày 8 giờ nữa', 'T6 25/12/2026', 'Câu hôm nay đang chờ')
  tapArea('tap_full')
  assert.equal(zepp.pushed.url, 'page/index')
  zepp.disk['fun.v1'] = '{"countdowns":[]}'
  widget.onResume()
  has('Chưa có ngày nào. Chạm để thêm.')
})

test('broken saved data still opens every page', () => {
  zepp.disk['fun.v1'] = '{"countdowns":[{"id":"x"}],"quiz":{"id":-5},"off":7'
  for (const page of pages) open(page, '1')
  zepp.disk['fun.v1'] = '{"countdowns":[{"id":"x"}],"quiz":{"id":-5},"off":7}'
  for (const page of pages) open(page, 'nonsense')
})

test('everything stays inside the rounded screen and buttons are easy to hit', () => {
  const R = 86
  for (const [name, ops] of Object.entries(samples())) {
    const swiper = /^(people|coin|dice|number)/.test(name)
    const bottom = Math.max(450, ...ops.map((op) => op.y + op.h))
    for (const op of ops) {
      if (op.type === 'image' && op.src === 'glow') continue // the glass cuts its corners
      if (op.src === 'tap_full') continue
      const what = `${name}: ${op.type} ${op.text ?? ''} at y=${op.y}`
      // A tall page scrolls: then only its top and its end meet the corners.
      const edge = Math.min(op.y, (swiper ? 450 : bottom) - op.y - op.h)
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

test('app.json points at files and images that exist', () => {
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url)))
  assert.equal(app.app.appId, 27113)
  const { module } = app.targets['390x450-amazfit-bip-6']
  const files = [...module.page.pages, ...module['secondary-widget'].widgets.map((w) => w.path)]
  files.forEach((f) => assert.ok(existsSync(new URL(`../${f}.js`, import.meta.url)), f))
  const assets = new URL('../assets/390x450-amazfit-bip-6/', import.meta.url)
  for (const f of ['icon.png', 'preview_en-US.png', 'glow.png', 'fonts/Medium.ttf', 'fonts/Bold.ttf']) {
    assert.ok(existsSync(new URL(f, assets)), f)
  }
  // Every image a screen uses.
  for (const ops of Object.values(samples())) {
    for (const op of ops) {
      if (op.type === 'image') assert.ok(existsSync(new URL(`${op.src}.png`, assets)), op.src)
      if (op.type === 'tap') assert.ok(existsSync(new URL(`${op.src}_press.png`, assets)), op.src)
    }
  }
})
