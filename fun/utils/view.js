// Pure functions that turn the state into draw operations for draw.js:
// { type: text | rect | arc | image | tap | button, ...position, action? }
// Design size 390x450, corner radius 86.
import { BUILT_IN, canAdd, DATE_LIMITS, MAX_COUNTDOWNS, missingBuiltIns, NAMES, nameOf, nearest, sorted, targetOf, timeLeft } from './countdown.js'
import { choicesOf, stateOf, streakOf } from './quiz.js'
import { QUESTIONS } from './questions.js'
import { activeDishes, DISHES, LIMITS } from './random.js'

export const COLOR = {
  main: 0xffffff, dim: 0x9a9aa2, accent: 0xd08af0, pink: 0xf472b6, violet: 0xa78bfa, good: 0x4be0b0, red: 0xff5a5f,
  gold: 0xffc145, row: 0x17171b, track: 0x2a2a30, ink: 0x1a0b24, press: 0x4a4a52,
}
export const SCREEN_H = 450
export const RANDOM_SCREENS = 4

const X = 36
const W = 318
const DAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
const WEEKDAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy']

const text = (value, y, h, size, color, extra) =>
  ({ type: 'text', x: X, y, w: W, h, text: `${value}`, size, color, align: 'left', ...extra })
const center = (value, y, h, size, color, extra) => text(value, y, h, size, color, { align: 'center', ...extra })
const rect = (x, y, w, h, color, radius) => ({ type: 'rect', x, y, w, h, color, radius })
const button = (value, x, y, w, h, action, tone, size) =>
  ({ type: 'button', x, y, w, h, text: value, action, ...(tone && { tone }), ...(size && { size }) })
const image = (src, x, y, w, h) => ({ type: 'image', src, x, y, w, h })
const tap = (src, x, y, w, h, action) => ({ type: 'tap', src, x, y, w, h, action })
const glow = image('glow', 0, 0, 390, 230)
const title = (value) => center(value, 22, 38, 25, COLOR.main, { bold: true })
const note = (value, y, h, color = COLOR.dim) => center(value, y, h, 19, color, { wrap: true })
// Keeps the end of a scrolling page away from the bottom corners.
const end = (y) => rect(194, y, 2, 56, 0x000000, 0)

const pad = (n) => (n < 10 ? `0${n}` : `${n}`)
const dateText = (ms) => { const t = new Date(ms); return `${DAYS[t.getDay()]} ${pad(t.getDate())}/${pad(t.getMonth() + 1)}/${t.getFullYear()}` }
const longDate = (ms) => { const t = new Date(ms); return `${WEEKDAYS[t.getDay()]}, ${pad(t.getDate())}/${pad(t.getMonth() + 1)}/${t.getFullYear()}` }

// The font's digits differ in width, so each gets its own box and a ticking number does not shake.
function digits(value, y, size, color, h = Math.round(size * 1.25)) {
  const w = Math.round(size * 0.74)
  const gap = Math.round(size * 0.32)
  const colons = [...value].filter((c) => c === ':').length
  const total = (value.length - colons) * w + colons * gap
  let x = Math.round(195 - total / 2)
  return [...value].map((c) => {
    const op = center(c, y, h, size, color, { x, w: c === ':' ? gap : w, bold: true })
    x += op.w
    return op
  })
}

function stepper(key, label, value, y, can, extra = {}) {
  const side = (name, x, by, active) => (active ? [button(name, x, y, 68, 66, { step: { key, by }, ...extra })] : [])
  return [
    ...side('-', 30, -1, can.down),
    center(label, y + 2, 28, 19, COLOR.dim, { x: 102, w: 186 }),
    center(value, y + 28, 36, 25, COLOR.main, { x: 102, w: 186, bold: true }),
    ...side('+', 292, 1, can.up),
  ]
}

// Puts screens under each other, with page dots on the right edge.
function stack(screens) {
  const top = 225 - screens.length * 9 + 5
  return screens.flatMap((ops, i) => [
    glow,
    ...ops,
    ...screens.map((_, n) => rect(376, top + n * 18, 8, 8, n === i ? COLOR.accent : COLOR.track, 4)),
  ].map((op) => ({ ...op, y: op.y + i * SCREEN_H })))
}

// ---- Menu ----

function countdownValue(items, now) {
  const first = nearest(items, now)
  if (!first) return 'chưa có'
  const left = timeLeft(first, now)
  return left.today ? 'hôm nay!' : `còn ${left.days} ngày`
}

const QUIZ_TEXT = { new: 'câu mới', right: 'đúng rồi', wrong: 'sai, mai nhé' }

export function buildMenu(s, now, today) {
  const items = [
    ['Đếm ngược', countdownValue(s.countdowns, now), 'page/countdowns', 'hourglass'],
    ['Ăn gì?', s.dish || `${activeDishes(s.off).length} món`, 'page/lunch', 'bowl'],
    ['Ngẫu nhiên', 'xu, xúc xắc...', 'page/random', 'dice'],
    ['Đố vui', QUIZ_TEXT[stateOf(s.quiz, today)], 'page/quiz', 'question'],
  ]
  return [
    glow,
    title('Vui'),
    ...items.flatMap(([label, value, url, icon], i) => {
      const x = 36 + (i % 2) * 163
      const y = 78 + Math.floor(i / 2) * 152
      const inside = { x: x + 6, w: 143 }
      return [
        rect(x, y, 155, 144, COLOR.row, 26),
        image(`ic_${icon}`, x + 57, y + 16, 40, 40),
        center(label, y + 64, 34, 22, COLOR.main, { ...inside, bold: true }),
        center(value, y + 98, 30, 19, COLOR.dim, inside),
        tap('tap_tile', x, y, 155, 144, { open: url }),
      ]
    }),
    ...(streakOf(s.quiz, today) > 1 ? [center(`Chuỗi đố vui: ${streakOf(s.quiz, today)} ngày`, 384, 30, 19, COLOR.pink)] : []),
  ]
}

// ---- Countdowns ----

const STRIP = { tet: COLOR.red, xmas: COLOR.good, newyear: COLOR.gold, custom: COLOR.accent }
const ROW_H = 86

function countdownRow(item, now, y) {
  const left = timeLeft(item, now)
  const value = left.today ? 'hôm nay!' : left.past ? `${left.ago} ngày trước`
    : left.days >= 100 ? `${left.days} ngày` : left.days ? `${left.days} ngày ${left.hours} giờ` : `${left.hours} giờ nữa`
  const name = item.kind === 'custom' ? item.name : BUILT_IN[item.kind]
  return [
    rect(X, y, W, ROW_H, COLOR.row, 22),
    rect(X + 12, y + 18, 6, ROW_H - 36, left.past ? COLOR.track : STRIP[item.kind], 3),
    text(name, y + 8, 36, 22, left.past ? COLOR.dim : COLOR.main, { x: X + 30, w: W - 48, bold: true }),
    text(dateText(left.target).slice(3), y + 46, 30, 18, COLOR.dim, { x: X + 30, w: 118 }),
    text(value, y + 44, 32, 20, left.today ? COLOR.pink : left.past ? COLOR.dim : COLOR.main,
      { x: X + 140, w: W - 158, align: 'right', bold: true }),
    tap('tap_row', X, y, W, ROW_H, { open: 'page/countdown', params: `${item.id}` }),
  ]
}

export function buildCountdowns(s, now) {
  const list = sorted(s.countdowns, now)
  const rows = list.flatMap((item, i) => countdownRow(item, now, 70 + i * (ROW_H + 10)))
  const y = 70 + list.length * (ROW_H + 10)
  return [
    glow,
    title('Đếm ngược'),
    ...(list.length ? rows : [note('Chưa có mục nào. Thêm Tết, Giáng sinh hay một ngày của riêng bạn.', 120, 90)]),
    ...(canAdd(s.countdowns)
      ? [button('+ Thêm', X, list.length ? y + 4 : 240, W, 62, { open: 'page/add' }, 'on')]
      : [note(`Tối đa ${MAX_COUNTDOWNS} mục. Xoá bớt để thêm.`, y + 4, 62)]),
    end((list.length ? y + 4 : 240) + 62),
  ]
}

export function buildDetail(s, id, now, confirm) {
  const item = s.countdowns.find((i) => i.id === id)
  if (!item) return [glow, title('Đếm ngược'), note('Mục này đã bị xoá.', 160, 60)]
  const left = timeLeft(item, now)
  const yearly = item.kind !== 'custom' || item.yearly
  let body
  if (left.today) {
    body = [center('Hôm nay!', 130, 90, 60, COLOR.pink, { bold: true }), center('Chúc vui nhé', 226, 34, 22, COLOR.dim)]
  } else if (left.past) {
    body = [...digits(`${left.ago}`, 108, 84, COLOR.dim), center('ngày trước', 210, 32, 22, COLOR.dim)]
  } else {
    body = [
      ...digits(`${left.days}`, 96, 84, COLOR.main),
      center('ngày', 196, 32, 22, COLOR.dim),
      ...digits(`${pad(left.hours)}:${pad(left.minutes)}:${pad(left.seconds)}`, 236, 44, COLOR.pink, 56),
      center('giờ   phút   giây', 292, 26, 17, COLOR.dim),
    ]
  }
  return [
    glow,
    title(nameOf(item, now)),
    center(longDate(left.target), 60, 30, 20, COLOR.dim),
    ...body,
    ...(yearly ? [center('lặp lại hằng năm', 324, 30, 18, COLOR.dim)] : []),
    confirm
      ? button('Chạm lần nữa để xoá', 50, 364, 290, 62, { remove: id }, 'bad', 21)
      : button('Xoá', 95, 364, 200, 62, { confirm: true }),
  ]
}

// Step 1 of adding: pick a holiday or a name.
export function buildAddNames(s) {
  const holidays = missingBuiltIns(s.countdowns)
  const ops = [glow, title('Thêm đếm ngược'), center(`còn ${MAX_COUNTDOWNS - s.countdowns.length} chỗ`, 58, 28, 19, COLOR.dim)]
  let y = 96
  if (holidays.length) {
    ops.push(text('Ngày lễ', y, 30, 19, COLOR.dim))
    y += 34
    holidays.forEach((kind) => { ops.push(button(BUILT_IN[kind], X, y, W, 62, { holiday: kind })); y += 70 })
    y += 6
  }
  ops.push(text('Ngày của bạn', y, 30, 19, COLOR.dim))
  y += 34
  NAMES.forEach((name) => { ops.push(button(name, X, y, W, 62, { name })); y += 70 })
  ops.push(end(y))
  return ops
}

// Step 2: the date of a custom countdown. draft: { name, y, m, d, yearly }
export function buildAddDate(draft, now) {
  const year = new Date(now).getFullYear()
  const target = targetOf({ kind: 'custom', ...draft }, now)
  const left = timeLeft({ kind: 'custom', ...draft }, now)
  const all = { up: true, down: true }
  const summary = left.past ? 'Ngày này đã qua' : left.today ? `${WEEKDAYS[new Date(target).getDay()]} · hôm nay`
    : `${WEEKDAYS[new Date(target).getDay()]} · còn ${Math.ceil((target - now) / 86400000)} ngày`
  return [
    glow,
    title(draft.name),
    ...stepper('d', 'Ngày', `${draft.d}`, 58, all),
    ...stepper('m', 'Tháng', `${draft.m}`, 128, all),
    ...stepper('y', 'Năm', `${draft.y}`, 198, { down: draft.y > year, up: draft.y < year + DATE_LIMITS.years }),
    center(summary, 266, 32, 20, left.past ? COLOR.red : COLOR.dim),
    button(`Hằng năm: ${draft.yearly ? 'bật' : 'tắt'}`, 60, 302, 270, 60, { yearly: !draft.yearly }, draft.yearly ? 'on' : null, 21),
    ...(left.past ? [] : [button('Lưu', 95, 370, 200, 62, { save: true }, 'on')]),
  ]
}

// ---- Lunch ----

const dishSize = (name) => (name.length <= 8 ? 50 : name.length <= 11 ? 40 : 34)

export function buildLunch(s, { dish = s.dish, rolling = false, shake = false } = {}) {
  const count = activeDishes(s.off).length
  return [
    glow,
    title('Trưa nay ăn gì?'),
    rect(X, 72, W, 196, COLOR.row, 26),
    center(dish ? 'Hôm nay ăn' : 'Chưa chọn', 90, 30, 19, COLOR.dim),
    center(dish || '?', 126, 80, dish ? dishSize(dish) : 60, rolling ? COLOR.dim : COLOR.pink, { x: 50, w: 290, bold: true }),
    center(shake ? 'lắc tay để đổi món' : `${count} món trong danh sách`, 220, 30, 18, COLOR.dim),
    button(dish ? 'Đổi món' : 'Chọn món', X, 282, W, 66, { roll: 'dish' }, 'on'),
    button(`Danh sách · ${count}/${DISHES.length}`, 70, 362, 250, 62, { open: 'page/dishes' }, null, 21),
  ]
}

export function buildDishes(s) {
  const count = activeDishes(s.off).length
  const rows = Math.ceil(DISHES.length / 2)
  return [
    glow,
    title('Danh sách món'),
    center(`${count}/${DISHES.length} món đang bật`, 58, 28, 19, COLOR.dim),
    ...DISHES.map((name, i) => button(name, i % 2 ? 199 : 36, 96 + Math.floor(i / 2) * 72, 155, 64,
      { toggle: name }, s.off.includes(name) ? null : 'on', 19)),
    note('Chạm để bật hoặc tắt. Luôn giữ ít nhất 1 món.', 96 + rows * 72 + 6, 60),
    end(96 + rows * 72 + 66),
  ]
}

// ---- Random: four screens in one page ----

function dieFace(value, x, y, size, color) {
  const at = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]],
    5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] }[value]
  const pip = Math.round(size * 0.18)
  const step = Math.round((size - 2 * pip) / 3)
  return [
    rect(x, y, size, size, color, Math.round(size * 0.2)),
    ...at.map(([c, r]) => rect(x + pip + c * step + Math.round((step - pip) / 2),
      y + pip + r * step + Math.round((step - pip) / 2), pip, pip, COLOR.ink, pip / 2)),
  ]
}

const shakeHint = (shake) => (shake ? [center('hoặc lắc tay', 330, 28, 18, COLOR.dim)] : [])
const go = (name, kind) => button(name, X, 364, W, 62, { roll: kind }, 'on')

// r: { people, coin, dice, number, tally, rolling } — the last results of this visit.
export function buildRandom(s, r = {}, shake = false) {
  const busy = (kind) => r.rolling === kind
  const people = [
    title('Ai trả tiền?'),
    ...stepper('people', 'Số người', `${s.people} người`, 62,
      { down: s.people > LIMITS.people.min, up: s.people < LIMITS.people.max }),
    ...(r.people
      ? [center('Người số', 146, 30, 20, COLOR.dim), ...digits(`${r.people}`, 172, 96, busy('people') ? COLOR.dim : COLOR.pink, 116),
        center(busy('people') ? '...' : 'trả tiền nhé!', 290, 32, 21, COLOR.main, { bold: true })]
      : [center('?', 166, 120, 90, COLOR.track, { bold: true }), note(`Mỗi người nhận một số từ 1 đến ${s.people}`, 288, 34)]),
    ...shakeHint(shake),
    go('Chọn người', 'people'),
  ]
  const heads = r.coin === 'heads'
  const coin = [
    title('Tung đồng xu'),
    rect(110, 82, 170, 170, r.coin ? (busy('coin') ? COLOR.track : heads ? COLOR.pink : COLOR.violet) : COLOR.row, 85),
    center(r.coin ? (heads ? 'Ngửa' : 'Sấp') : '?', 122, 90, r.coin ? 40 : 60, r.coin && !busy('coin') ? COLOR.ink : COLOR.dim,
      { x: 120, w: 150, bold: true }),
    center(r.tally ? `Ngửa ${r.tally.heads} · Sấp ${r.tally.tails}` : 'Ngửa hay sấp?', 270, 32, 20, COLOR.dim),
    ...shakeHint(shake),
    go('Tung', 'coin'),
  ]
  const faces = r.dice || Array.from({ length: s.dice }, () => 0)
  const size = 86
  const left = Math.round(195 - (faces.length * size + (faces.length - 1) * 18) / 2)
  const dice = [
    title('Xúc xắc'),
    ...stepper('dice', 'Số xúc xắc', `${s.dice} viên`, 62, { down: s.dice > LIMITS.dice.min, up: s.dice < LIMITS.dice.max }),
    ...faces.flatMap((v, i) => (v
      ? dieFace(v, left + i * (size + 18), 152, size, busy('dice') ? COLOR.dim : COLOR.main)
      : [rect(left + i * (size + 18), 152, size, size, COLOR.row, 17), center('?', 162, 66, 40, COLOR.dim, { x: left + i * (size + 18), w: size, bold: true })])),
    center(r.dice && !busy('dice') && r.dice.length > 1 ? `Tổng ${r.dice.reduce((a, b) => a + b, 0)}` : '', 256, 36, 24, COLOR.pink, { bold: true }),
    ...shakeHint(shake),
    go('Gieo', 'dice'),
  ]
  const { from, to } = s.range
  const number = [
    title('Số ngẫu nhiên'),
    ...stepper('from', 'Từ', `${from}`, 58, { down: from > 0, up: from < to - 1 }, { range: true }),
    ...stepper('to', 'Đến', `${to}`, 130, { down: to > from + 1, up: to < 9999 }, { range: true }),
    ...(r.number !== undefined
      ? digits(`${r.number}`, 208, 76, busy('number') ? COLOR.dim : COLOR.pink, 96)
      : [center('?', 208, 96, 70, COLOR.track, { bold: true })]),
    ...shakeHint(shake),
    go('Quay số', 'number'),
  ]
  return stack([people, coin, dice, number])
}

// ---- Quiz ----

// About how many lines a wrapped text takes; Be Vietnam Pro is wide, so this is generous.
const lines = (value, width, size) => Math.max(1, Math.ceil(value.length / Math.floor(width / (size * 0.56))))

export function buildQuiz(s, today) {
  const { quiz } = s
  if (quiz.day !== today) return [glow, title('Đố vui'), note('Đang chuẩn bị câu hỏi...', 160, 60)]
  const c = choicesOf(quiz.id)
  const state = stateOf(quiz, today)
  const streak = streakOf(quiz, today)
  const qh = lines(c.question, 282, 22) * 32 + 24
  let y = 96 + qh + 14
  const ops = [
    glow,
    title('Đố vui'),
    center(`${c.topic} · chuỗi ${streak} ngày`, 58, 30, 19, COLOR.pink),
    rect(X, 96, W, qh, COLOR.row, 22),
    text(c.question, 108, qh - 20, 22, COLOR.main, { x: X + 18, w: W - 36, align: 'center', wrap: true, bold: true }),
  ]
  c.answers.forEach((answer, i) => {
    if (state === 'new') {
      ops.push(button(answer, X, y, W, 62, { answer: i, day: quiz.day }, null, 21))
    } else {
      const fill = i === c.right ? COLOR.good : i === quiz.picked ? COLOR.red : COLOR.row
      ops.push(rect(X, y, W, 62, fill, 31))
      ops.push(center(answer, y, 62, 21, fill === COLOR.row ? COLOR.dim : COLOR.ink, { x: X + 16, w: W - 32, bold: true }))
    }
    y += 70
  })
  if (state !== 'new') {
    ops.push(center(state === 'right' ? 'Đúng rồi!' : 'Chưa đúng', y + 4, 40, 26, state === 'right' ? COLOR.good : COLOR.red, { bold: true }))
    ops.push(center(state === 'right' ? `Chuỗi ${streak} ngày liền` : 'Chuỗi về 0. Mai làm lại nhé', y + 44, 30, 20, COLOR.main))
    y += 84
  }
  const asked = quiz.used.length
  ops.push(...[
    ['Đã trả lời', `${quiz.answered} câu`],
    ['Trả lời đúng', `${quiz.correct} câu`],
    ['Chuỗi dài nhất', `${quiz.best} ngày`],
    ['Câu chưa hỏi', `${QUESTIONS.length - asked}`],
  ].flatMap(([label, value], i) => [
    text(label, y + 8 + i * 34, 32, 20, COLOR.dim, { w: 170 }),
    text(value, y + 8 + i * 34, 32, 20, COLOR.main, { x: X + 170, w: W - 170, align: 'right', bold: true }),
  ]))
  y += 8 + 4 * 34
  ops.push(note(state === 'new' ? 'Mỗi ngày một câu. Chọn kỹ nhé!' : 'Câu mới vào ngày mai.', y + 6, 34))
  ops.push(end(y + 40))
  return ops
}

// ---- Swipe widget ----

const QUIZ_STATE = {
  new: ['Câu hôm nay đang chờ', COLOR.pink],
  right: ['Đã trả lời đúng', COLOR.good],
  wrong: ['Hôm nay sai rồi', COLOR.red],
}

export function buildWidget(s, now, today) {
  const first = nearest(s.countdowns, now)
  const left = first && timeLeft(first, now)
  const top = !first
    ? [center('Đếm ngược', 46, 36, 24, COLOR.main, { bold: true }), note('Chưa có ngày nào. Chạm để thêm.', 100, 80)]
    : [
      center(nameOf(first, now), 30, 38, 24, COLOR.main, { bold: true }),
      ...(left.today
        ? [center('Hôm nay!', 80, 90, 56, COLOR.pink, { bold: true })]
        : digits(`${left.days}`, 66, 84, COLOR.main, 106)),
      center(left.today ? '' : left.days ? `ngày ${left.hours} giờ nữa` : `${left.hours} giờ ${left.minutes} phút nữa`, 170, 32, 21, COLOR.pink),
      center(dateText(left.target), 202, 30, 19, COLOR.dim),
    ]
  const state = stateOf(s.quiz, today)
  const [label, color] = QUIZ_STATE[state]
  const streak = streakOf(s.quiz, today)
  return [
    glow,
    ...top,
    rect(X, 250, W, 124, COLOR.row, 24),
    center('Đố vui', 262, 30, 19, COLOR.dim),
    center(label, 294, 36, 23, color, { bold: true }),
    center(streak ? `chuỗi ${streak} ngày` : 'chưa có chuỗi', 332, 30, 19, COLOR.dim),
    tap('tap_full', 0, 0, 390, 450, { open: 'page/index' }),
  ]
}
