// Pure functions that turn data into draw operations:
// { type: text | rect | image | tap | button, ...position, action? }. draw.js puts them on the screen.
import { CHI, hourChi } from './calendar.js'
import { CALL_WHEN, callLine, callStatus, MAX_CALLS, WHO } from './calls.js'
import { dateLabel, MAX_MINE, mineName, nextLunar, PEOPLE, TYPES } from './events.js'
import { eventItems, MAX_ITEMS, PREP } from './prep.js'
import { anyOn, CATEGORIES, MAX_ALARMS, WHEN } from './reminders.js'

export const COLOR = {
  main: 0xffffff, dim: 0x9a9aa2, accent: 0xffc65c, holiday: 0xff7a6b, red: 0xff5a5f,
  row: 0x17171b, track: 0x2a2a30, ink: 0x1f1403, press: 0x4a4a52, black: 0x000000,
}
export const SCREEN_H = 450
export const HOME_SCREENS = 4
export const CELL = { x: 13, y: 112, w: 52, h: 60 }

const X = 36
const W = 318
const ROW = { x: 25, w: 340, h: 62 } // the size of tap_row.png
const KIND_COLOR = { off: COLOR.holiday, mine: COLOR.accent, day: COLOR.dim }

const pad = (n) => (n < 10 ? `0${n}` : `${n}`)
const text = (value, y, h, size, color, extra) =>
  ({ type: 'text', x: X, y, w: W, h, text: value, size, color, align: 'center', ...extra })
const rect = (x, y, w, h, color, radius) => ({ type: 'rect', x, y, w, h, color, radius })
const button = (value, x, y, w, h, action, color = COLOR.main) =>
  ({ type: 'button', x, y, w, h, text: value, color, action })
const image = (src, x, y, w, h) => ({ type: 'image', src, x, y, w, h })
export const GLOW = image('glow', 0, 0, 390, 230)
const title = (value) => text(value, 22, 38, 25, COLOR.main, { x: 60, w: 270, bold: true })
// Text at the very end keeps the last button away from the rounded corners when scrolled down.
const bottomSpace = (y) => text('', y, 40, 18, COLOR.black)

const solarText = ({ day, month, year }) => `${pad(day)}/${pad(month)}/${year}`
const daysText = (days) =>
  (days === 0 ? 'hôm nay' : days === 1 ? 'ngày mai' : days > 0 ? `${days} ngày` : `${-days} ngày trước`)

// The moon as it looks on this lunar day, next to the date.
function bigLunar({ day, month, leap }, y, note = 'âm lịch') {
  const side = { x: 178, w: 178, align: 'left' }
  return [
    image(`moon/${day}`, 60, y, 100, 100),
    text(`${day}/${month}`, y + 2, 66, 54, COLOR.main, { ...side, bold: true }),
    text(leap ? 'nhuận' : note, y + 68, 28, 19, leap ? COLOR.accent : COLOR.dim, side),
  ]
}

const infoRow = (label, value, y) => [
  text(label, y, 31, 21, COLOR.dim, { w: 110, align: 'left' }),
  text(value, y, 31, 21, COLOR.main, { x: X + 110, w: W - 110, align: 'right', bold: true }),
]
const infoRows = (info, y) => [
  ...infoRow('Năm', info.yearName, y),
  ...infoRow('Tháng', info.monthName, y + 29),
  ...infoRow('Ngày', info.dayName, y + 58),
  ...infoRow(info.termStarts ? 'Vào tiết' : 'Tiết khí', info.term, y + 87),
]

// Hour chi c runs from 2c-1 to 2c+1 o'clock.
const hourText = (chi) => `${CHI[chi]} ${(chi * 2 + 23) % 24}-${chi * 2 + 1}`
const hourRows = (hours, y, nowChi) => [
  text('Giờ hoàng đạo (dân gian)', y, 26, 18, COLOR.dim),
  ...hours.map((chi, i) => text(hourText(chi), y + 27 + Math.floor(i / 3) * 28, 28, 17,
    chi === nowChi ? COLOR.accent : COLOR.main, { bold: chi === nowChi, x: 27 + (i % 3) * 112, w: 112 })),
]

// A card with a colour strip, a name, and a line below it split left and right.
const cardRow = ({ name, left, right, rightColor = COLOR.accent, strip }, y, action) => [
  rect(ROW.x, y, ROW.w, ROW.h, COLOR.row, 20),
  rect(37, y + 14, 5, 34, strip, 2),
  text(name, y + 5, 30, 20, COLOR.main, { x: 52, w: 298, align: 'left', bold: true }),
  text(left, y + 34, 24, 17, COLOR.dim, { x: 52, w: 196, align: 'left' }),
  text(right, y + 34, 24, 17, rightColor, { x: 250, w: 100, align: 'right' }),
  ...(action ? [{ type: 'tap', src: 'row', ...ROW, y, action }] : []),
]
const eventRow = ({ jd, name, kind }, y, today, action) =>
  cardRow({ name, left: dateLabel(jd), right: daysText(jd - today), strip: KIND_COLOR[kind] }, y, action)

// A row with a tick box. The box is always an image, so ticking only swaps its file.
const checkRow = (label, on, y, action, color) => [
  rect(ROW.x, y, ROW.w, ROW.h, COLOR.row, 20),
  image(on ? 'check_on' : 'check_off', 41, y + 15, 32, 32),
  text(label, y, ROW.h, 20, color, { x: 88, w: 262, align: 'left', bold: true }),
  { type: 'tap', src: 'row', ...ROW, y, action },
]
// Ticked items fade: what is left stays white.
const tickRows = (list, ticks, y) => list.items.map((item, i) => {
  const done = (ticks[list.key] || []).indexOf(item) >= 0
  return checkRow(PREP[item], done, y + i * 68, { tick: list.key, item }, done ? COLOR.dim : COLOR.main)
}).flat()
const doneText = (list, ticks) => `${(ticks[list.key] || []).filter((i) => list.items.indexOf(i) >= 0).length}/${list.items.length}`
const whenText = (when) => (when ? 'ngày mai' : 'hôm nay')

const CALL_COLOR = { never: COLOR.accent, ok: COLOR.track, due: COLOR.accent, late: COLOR.red }
const CALL_H = 76
// One person: the left part opens it, "Vừa gọi" records today (and takes it back the same day).
const callRow = (person, index, y, today, open) => {
  const { state } = callStatus(person, today)
  const called = person.last === today
  return [
    rect(ROW.x, y, ROW.w, CALL_H, COLOR.row, 20),
    rect(37, y + 16, 5, 44, CALL_COLOR[state], 2),
    text(WHO[person.who], y + 6, 32, 21, COLOR.main, { x: 52, w: 170, align: 'left', bold: true }),
    text(callLine(person, today), y + 40, 26, 17, state === 'ok' ? COLOR.dim : CALL_COLOR[state], { x: 52, w: 170, align: 'left' }),
    { type: 'tap', src: 'call', x: ROW.x, y, w: 196, h: CALL_H, action: open },
    button(called ? 'Hoàn tác' : 'Vừa gọi', 226, y + 8, 128, 60, { call: index }, called ? COLOR.dim : COLOR.accent),
  ]
}
const callNames = (calls) => calls.map(({ person }) => WHO[person.who]).join(', ')
const callDue = ({ state, late }) => (state === 'late' ? `quá ${late} ngày` : state === 'due' ? 'hôm nay' : 'chưa gọi')
const nextMoon = (counts) => `mùng 1: ${daysText(counts.firstDay)} · rằm: ${daysText(counts.fullMoon)}`

// The second home screen: what to prepare, and who to call.
function todoScreen({ list, calls, people }, counts, today) {
  const card = (y, icon, label, page) => [
    rect(ROW.x, y, ROW.w, 150, COLOR.row, 26),
    image(`ic_${icon}`, 45, y + 18, 32, 32),
    text(label, y + 18, 32, 19, COLOR.dim, { x: 86, w: 140, align: 'left' }),
    { type: 'tap', src: 'card', x: ROW.x, y, w: ROW.w, h: 150, action: { page } },
  ]
  const lines = (y, right, rightColor, big, small, smallColor) => [
    text(right, y + 18, 32, 21, rightColor, { x: 226, w: 120, align: 'right', bold: true }),
    text(big, y + 60, 36, 23, COLOR.main, { x: 45, w: 300, align: 'left', bold: true }),
    text(small, y + 100, 28, 18, smallColor, { x: 45, w: 300, align: 'left' }),
  ]
  const prep = list
    ? lines(70, `${list.items.length - list.left.length}/${list.items.length}`, COLOR.accent, list.name,
      `${whenText(list.when)} · ${list.left.length ? `còn ${list.left.length} việc` : 'đã xong'}`, list.left.length ? COLOR.dim : COLOR.accent)
    : lines(70, '', COLOR.dim, 'Chưa có việc', nextMoon(counts), COLOR.dim)
  const [first] = calls
  let call = lines(232, '', COLOR.dim, 'Chưa có ai', 'Chạm để thêm bố, mẹ…', COLOR.dim)
  if (first) {
    const color = first.state === 'late' ? COLOR.red : COLOR.accent
    call = lines(232, callDue(first), color, callNames(calls), callLine(first.person, today), color)
  } else if (people) call = lines(232, '', COLOR.dim, 'Đã gọi đủ', `${people} người · chưa ai quá hạn`, COLOR.dim)
  return [
    title('Việc hôm nay'),
    ...card(70, 'check', 'Chuẩn bị', 'todo'),
    ...prep,
    ...card(232, 'phone', 'Gọi về nhà', 'calls'),
    ...call,
  ]
}

// Four screens stacked vertically: today, things to do, coming events, menu.
// home: { info, counts, events, todo: todoSummary, reminders: plan | null }
export function buildHome({ info, counts, events, todo, reminders }, hour) {
  const [next] = events
  const today = [
    text(`${info.weekday}, ${solarText(info.solar)}`, 22, 34, 21, COLOR.main, { x: 40, w: 310, bold: true }),
    ...bigLunar(info.lunar, 62),
    ...infoRows(info, 168),
    text(next ? `${next.name} · ${daysText(next.jd - info.jd)}` : '', 286, 28, 18, COLOR.accent),
    ...hourRows(info.hours, 318, hourChi(hour)),
  ]

  const count = (label, days, x) => [
    text(daysText(days), 62, 32, 20, COLOR.accent, { x, w: 106, bold: true }),
    text(label, 94, 26, 19, COLOR.dim, { x, w: 106 }),
  ]
  const coming = [
    title('Sắp tới'),
    ...count('mùng 1', counts.firstDay, 36),
    ...count('rằm', counts.fullMoon, 142),
    ...count('Tết', counts.tet, 248),
    ...events.slice(0, 3).flatMap((e, i) => eventRow(e, 130 + i * 69, info.jd, { day: e.jd })),
    button('Cả năm', 85, 348, 220, 62, { page: 'events' }),
  ]

  const items = [
    ['Lịch tháng', 'month', 'calendar'], ['Đổi ngày', 'convert', 'swap'], ['Sự kiện', 'mine', 'heart'], ['Nhắc nhở', 'reminders', 'bell'],
  ]
  const menu = [
    title('Tiện ích'),
    ...items.flatMap(([label, page, icon], i) => {
      const x = 36 + (i % 2) * 163
      const y = 74 + Math.floor(i / 2) * 142
      return [
        rect(x, y, 155, 134, COLOR.row, 26),
        image(`ic_${icon}`, x + 57, y + 22, 40, 40),
        text(label, y + 78, 34, 21, COLOR.main, { x: x + 6, w: 143, bold: true }),
        { type: 'tap', src: 'tile', x, y, w: 155, h: 134, action: { page } },
      ]
    }),
    text(reminders ? `đang đặt ${reminders.count} lần nhắc` : 'nhắc nhở đang tắt', 368, 28, 18, COLOR.dim),
  ]

  const screens = [today, todoScreen(todo, counts, info.jd), coming, menu]
  return screens.flatMap((ops, i) => [
    GLOW,
    ...ops,
    ...screens.map((_, n) => rect(374, 194 + n * 18, 8, 8, n === i ? COLOR.accent : COLOR.track, 4)),
  ].map((op) => ({ ...op, y: op.y + i * SCREEN_H })))
}

const arrows = [
  button('<', 34, 20, 70, 62, { step: -1 }),
  button('>', 286, 20, 70, 62, { step: 1 }),
]

// grid comes from monthGrid. Every month has the same operations in the same order
// (only the row count moves the footer), so changing month updates widgets in place.
export function buildMonth({ month, year, grid, yearName, today }) {
  const { offset, days } = grid
  const rows = Math.ceil((offset + days.length) / 7)
  const at = (i) => ({ x: CELL.x + (i % 7) * CELL.w, y: CELL.y + Math.floor(i / 7) * CELL.h })
  const todayCell = days.findIndex((entry) => entry.jd === today)
  const box = at(Math.max(0, offset + todayCell))
  const ops = [
    GLOW,
    ...arrows,
    text(`${month}/${year}`, 20, 36, 27, COLOR.main, { x: 105, w: 180, bold: true }),
    text(yearName, 55, 26, 18, COLOR.dim, { x: 105, w: 180 }),
    rect(box.x + 1, box.y + 1, CELL.w - 2, CELL.h - 2, todayCell < 0 ? COLOR.black : COLOR.accent, 14),
    ...['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((name, i) =>
      text(name, 84, 28, 18, COLOR.dim, { x: at(i).x, w: CELL.w })),
  ]
  for (let i = 0; i < 37; i++) { // 31 days after at most 6 empty cells
    const entry = days[i - offset]
    const { x, y } = at(i)
    const isToday = entry && entry.jd === today
    const color = (normal) => (isToday ? COLOR.ink : normal)
    ops.push(
      text(entry ? `${entry.day}` : '', y + 5, 30, 22, color(entry && entry.event ? COLOR.holiday : COLOR.main), { x, w: CELL.w, bold: true }),
      text(entry ? entry.lunar : '', y + 34, 22, 17, color(entry && entry.special ? COLOR.accent : COLOR.dim), { x, w: CELL.w }),
    )
  }
  for (let i = 0; i < 37; i++) {
    const entry = days[i - offset]
    ops.push({ type: 'tap', src: 'cell', ...at(i), w: CELL.w, h: CELL.h, action: entry ? { day: entry.jd } : null })
  }
  const y = CELL.y + rows * CELL.h + 6
  return [
    ...ops,
    button(`${year - 1}`, 20, y, 100, 62, { step: -12 }),
    button('Hôm nay', 125, y, 140, 62, { today: true }),
    button(`${year + 1}`, 270, y, 100, 62, { step: 12 }),
    text('đỏ: ngày lễ, sự kiện', y + 68, 28, 18, COLOR.dim),
    bottomSpace(y + 96),
  ]
}

// lists: checklists of the day (none for past days), ticks: what is done.
export function buildDay(info, events, today, lists = [], ticks = {}) {
  const { lunar } = info
  let y = 446
  const names = events.map(({ name, kind }) => {
    y += 34
    return text(name, y - 34, 32, 21, kind === 'day' ? COLOR.main : KIND_COLOR[kind], { bold: true })
  })
  for (const list of lists) {
    names.push(text(`${list.name}: ${doneText(list, ticks)}`, y + 8, 30, 19, COLOR.accent, { x: 25, w: 340, bold: true }))
    names.push(...tickRows(list, ticks, y + 44))
    y += 44 + list.items.length * 68
  }
  return [
    GLOW,
    ...arrows,
    text(info.weekday, 20, 30, 21, COLOR.dim, { x: 105, w: 180 }),
    text(solarText(info.solar), 48, 34, 23, COLOR.main, { x: 105, w: 180, bold: true }),
    ...bigLunar(lunar, 88, `tháng ${lunar.length === 30 ? 'đủ' : 'thiếu'} ${lunar.length}`),
    text(info.jd - today > 1 ? `còn ${daysText(info.jd - today)}` : daysText(info.jd - today), 192, 32, 21, COLOR.accent, { bold: true }),
    ...infoRows(info, 230),
    ...hourRows(info.hours, 354, -1),
    ...names,
    button('Thêm sự kiện', 60, y + 8, 270, 62, { add: true }),
    text('Nội dung dân gian, chỉ để tham khảo.', y + 78, 52, 18, COLOR.dim, { wrap: true }),
    bottomSpace(y + 130),
  ]
}

export function buildMine(mine, today, reminderMode) {
  const ops = [GLOW, title('Sự kiện của tôi')]
  let y = 70
  // Keep the saved position with each event: the edit page needs it.
  const sorted = mine.map((e, index) => ({ index, name: mineName(e), kind: 'mine', jd: nextLunar(today, e) }))
    .sort((a, b) => a.jd - b.jd)
  for (const item of sorted) {
    ops.push(...eventRow(item, y, today, { edit: item.index }))
    y += 69
  }
  if (!mine.length) {
    ops.push(text('Chưa có sự kiện. Thêm ngày giỗ, sinh nhật âm: lặp lại mỗi năm.', y + 20, 90, 21, COLOR.main, { wrap: true }))
    y += 130
  }
  if (mine.length < MAX_MINE) {
    ops.push(button('+ Thêm', 85, y, 220, 62, { edit: 'new' }))
    y += 70
  }
  return [
    ...ops,
    text(`${mine.length}/${MAX_MINE} sự kiện · nhắc: ${WHEN[reminderMode]}`, y, 28, 17, COLOR.dim),
    bottomSpace(y + 28),
  ]
}

// One row that changes a value: [-fast] [-1] value [+1] [+fast]. fast is 0 for short lists.
function stepper(field, value, y, fast) {
  const w = 58
  const step = (label, x, by) => button(label, x, y, w, 62, { field, by })
  const inner = fast ? w + 4 : 0
  return [
    ...(fast ? [step(`-${fast}`, 26, -fast), step(`+${fast}`, 306, fast)] : []),
    step(fast ? '-1' : '<', 26 + inner, -1),
    step(fast ? '+1' : '>', 306 - inner, 1),
    text(value, y, 62, fast ? 18 : 22, COLOR.main, { bold: true, x: 84 + inner, w: 222 - 2 * inner }),
  ]
}

export function buildEdit({ event, isNew, confirming }, today) {
  const jd = nextLunar(today, event)
  const note = event.day === 30 ? 'Tháng thiếu thì tính ngày 29.' : 'Năm nhuận: lấy tháng thường.'
  const ops = [
    GLOW,
    title(isNew ? 'Thêm sự kiện' : 'Sửa sự kiện'),
    ...stepper('type', TYPES[event.type], 64, 0),
    ...stepper('who', PEOPLE[event.who] || '(không ghi)', 132, 0),
    ...stepper('day', `ngày ${event.day}`, 200, 5),
    ...stepper('month', `tháng ${event.month}`, 268, 3),
    text(`${dateLabel(jd)} · ${daysText(jd - today)}`, 336, 28, 17, COLOR.accent, { x: 25, w: 340 }),
    text(note, 362, 26, 17, COLOR.dim, { x: 25, w: 340 }),
    button('Lưu', 75, 394, 240, 62, { save: true }),
  ]
  if (!isNew) {
    ops.push(
      button(`Việc chuẩn bị (${eventItems(event).length})`, 45, 464, 300, 62, { items: true }),
      button(confirming ? 'Chạm lại để xóa' : 'Xóa', 75, 534, 240, 62, { remove: true }, COLOR.red),
    )
  }
  return [...ops, bottomSpace(isNew ? 456 : 596)]
}

// value: { fromLunar, day, month, leap, year }, info: dayInfo of the chosen day.
export function buildConvert({ fromLunar, day, month, leap, year }, info) {
  const { lunar } = info
  const result = fromLunar
    ? solarText(info.solar)
    : `${lunar.day}/${lunar.month}${lunar.leap ? ' nhuận' : ''}/${lunar.year}`
  return [
    GLOW,
    button(fromLunar ? 'Âm sang dương' : 'Dương sang âm', 65, 18, 260, 62, { flip: true }),
    ...stepper('day', `ngày ${day}`, 88, 5),
    ...stepper('month', leap ? `${month} nhuận` : `tháng ${month}`, 156, 3),
    ...stepper('year', `${year}`, 224, 10),
    text(result, 290, 40, 28, COLOR.accent, { bold: true }),
    text(`${info.weekday}, năm ${info.yearName}`, 330, 28, 18, COLOR.dim),
    button('Xem ngày', 95, 364, 200, 62, { day: info.jd }),
  ]
}

const CATEGORY_LABEL = { first: 'Mùng 1', full: 'Rằm', holiday: 'Ngày lễ', mine: 'Của tôi', calls: 'Gọi nhà' }

// plan: the saved plan or null. allowed: whether the watch lets the app set alarms.
export function buildReminders(settings, plan, allowed, pending) {
  const ops = [GLOW, title('Nhắc nhở')]
  const keys = [...CATEGORIES, 'calls']
  keys.forEach((key, i) => ops.push(
    text(CATEGORY_LABEL[key], 64 + i * 68, 62, 20, COLOR.dim, { x: 27, w: 92, align: 'left' }),
    button((key === 'calls' ? CALL_WHEN : WHEN)[settings[key]], 124, 64 + i * 68, 240, 62, { cycle: key },
      settings[key] ? COLOR.accent : COLOR.dim),
  ))
  ops.push(
    button(`Tối: ${settings.evening}:00`, 27, 404, 164, 62, { cycle: 'evening' }),
    button(`Sáng: ${settings.morning}:00`, 199, 404, 165, 62, { cycle: 'morning' }),
  )
  let status = 'Chọn ít nhất một mục để được nhắc.'
  let color = COLOR.dim
  if (anyOn(settings) && !allowed) {
    status = 'Chưa có quyền nhắc. Chạm lại một mục để cấp.'
    color = COLOR.red
  } else if (pending) {
    status = 'Đang đặt lịch nhắc…'
  } else if (anyOn(settings) && plan && plan.failed) {
    status = `Có ${plan.failed} lần nhắc không đặt được. Mở lại app để thử lại.`
    color = COLOR.red
  } else if (anyOn(settings) && plan) {
    const until = new Date(plan.until * 1000)
    status = plan.count
      ? `Đã đặt ${plan.count} lần nhắc, đến ${until.getDate()}/${until.getMonth() + 1}/${until.getFullYear()}.`
      : 'Chưa có ngày nào để nhắc.'
    color = COLOR.main
  }
  return [
    ...ops,
    text(status, 474, 56, 19, color, { wrap: true }),
    text(`Gọi nhà: nhắc vào ngày đến hạn. Tối đa ${MAX_ALARMS} lần nhắc một lượt. Mở app để đặt thêm.`, 532, 82, 18, COLOR.dim, { wrap: true }),
    bottomSpace(614),
  ]
}

// A tap anywhere on the swipe widget opens the app.
export function buildWidget({ info, counts, events, todo }) {
  const rows = []
  const { list, calls } = todo
  if (list && list.left.length) {
    rows.push({ name: list.name, left: `còn ${list.left.length} việc`, right: whenText(list.when), strip: COLOR.accent })
  }
  if (calls.length) {
    const color = calls[0].state === 'late' ? COLOR.red : COLOR.accent
    rows.push({ name: 'Gọi về nhà', left: callNames(calls), right: callDue(calls[0]), rightColor: color, strip: color })
  }
  for (const { jd, name, kind } of events) rows.push({ name, left: dateLabel(jd), right: daysText(jd - info.jd), strip: KIND_COLOR[kind] })
  return [
    GLOW,
    text(`${info.weekday}, ${solarText(info.solar)}`, 22, 34, 21, COLOR.main, { x: 45, w: 300, bold: true }),
    ...bigLunar(info.lunar, 62, `ngày ${info.dayName}`),
    ...rows.slice(0, 3).flatMap((row, i) => cardRow(row, 174 + i * 68)),
    text(`rằm: ${daysText(counts.fullMoon)} · mùng 1: ${daysText(counts.firstDay)}`, 384, 28, 17, COLOR.dim, { x: 50, w: 290 }),
    { type: 'tap', src: 'full', x: 0, y: 0, w: 390, h: 450, action: { page: 'today' } },
  ]
}

// Rows of the scrolling list, plus the ranges that give each kind its colour.
export const LIST_KINDS = ['off', 'mine', 'day']
export function listData(events, today) {
  const ranges = []
  events.forEach(({ kind }, i) => {
    const type_id = LIST_KINDS.indexOf(kind) + 1
    const last = ranges[ranges.length - 1]
    if (last && last.type_id === type_id) last.end = i
    else ranges.push({ start: i, end: i, type_id })
  })
  const rows = events.map(({ jd, name }) => ({ name, date: dateLabel(jd), days: daysText(jd - today) }))
  return { rows, ranges }
}

// "Việc hôm nay": the lists of today and tomorrow, then who to call.
export function buildTodo({ lists, calls, counts }, ticks, today) {
  const ops = [GLOW, title('Việc hôm nay')]
  let y = 70
  for (const list of lists) {
    ops.push(text(`${list.name} · ${whenText(list.when)}: ${doneText(list, ticks)}`, y, 30, 19, COLOR.accent, { x: 25, w: 340, bold: true }))
    ops.push(...tickRows(list, ticks, y + 36))
    y += 42 + list.items.length * 68
  }
  if (!lists.length) {
    ops.push(
      text('Hôm nay và ngày mai không có việc cần chuẩn bị.', y, 60, 20, COLOR.main, { wrap: true }),
      text(nextMoon(counts), y + 62, 28, 18, COLOR.dim),
    )
    y += 104
  }
  if (calls.length) {
    ops.push(text('Gọi về nhà', y, 30, 19, COLOR.accent, { x: 25, w: 340, bold: true }))
    y += 36
    for (const { person, index } of calls) {
      ops.push(...callRow(person, index, y, today, { page: 'calls' }))
      y += CALL_H + 8
    }
  }
  return [
    ...ops,
    button('Gọi về nhà', 60, y + 4, 270, 62, { page: 'calls' }),
    button('Sửa danh sách', 60, y + 74, 270, 62, { page: 'prep' }),
    bottomSpace(y + 136),
  ]
}

// Every checklist: mùng 1, rằm, then the own events in their saved order.
export function buildPrep(prep, mine) {
  const count = (items) => (items.length ? `${items.length} việc` : 'không có')
  const ops = [
    GLOW, title('Việc chuẩn bị'),
    ...cardRow({ name: 'Mùng 1', left: 'mỗi tháng', right: count(prep.first), strip: COLOR.accent }, 70, { list: 'first' }),
    ...cardRow({ name: 'Rằm', left: 'mỗi tháng', right: count(prep.full), strip: COLOR.accent }, 139, { list: 'full' }),
  ]
  let y = 208
  mine.forEach((e, i) => {
    ops.push(...cardRow({ name: mineName(e), left: `${e.day}/${e.month} âm`, right: count(eventItems(e)), strip: COLOR.accent }, y, { list: `${i}` }))
    y += 69
  })
  if (!mine.length) {
    ops.push(text('Thêm sự kiện (giỗ, sinh nhật…) để có danh sách riêng.', y + 4, 56, 18, COLOR.dim, { wrap: true }))
    y += 60
  }
  return [
    ...ops,
    text('Nhắc nhở ghi kèm các việc chưa xong.', y + 4, 28, 17, COLOR.dim),
    bottomSpace(y + 32),
  ]
}

// One checklist: every item of PREP, on or off.
export function buildItems(name, items) {
  const ops = [
    GLOW, title(name),
    text(`đã chọn ${items.length}/${MAX_ITEMS} việc`, 60, 28, 18, COLOR.dim),
    ...PREP.flatMap((label, i) => {
      const on = items.indexOf(i) >= 0
      return checkRow(label, on, 96 + i * 68, { item: i }, on ? COLOR.main : COLOR.dim)
    }),
  ]
  const y = 96 + PREP.length * 68
  return [...ops, button('Xong', 85, y + 4, 220, 62, { done: true }), bottomSpace(y + 66)]
}

// "Gọi về nhà": everyone with the days since the last call.
export function buildCalls(people, today, mode) {
  const ops = [GLOW, title('Gọi về nhà')]
  let y = 70
  people.forEach((person, i) => {
    ops.push(...callRow(person, i, y, today, { edit: i }))
    y += CALL_H + 8
  })
  if (!people.length) {
    ops.push(text('Thêm người thân, chọn bao lâu gọi một lần. Gọi xong chạm "Vừa gọi".', y + 6, 90, 20, COLOR.main, { wrap: true }))
    y += 104
  }
  if (people.length < MAX_CALLS) {
    ops.push(button('+ Thêm người', 75, y, 240, 62, { edit: 'new' }))
    y += 70
  }
  return [
    ...ops,
    text(`${people.length}/${MAX_CALLS} người · nhắc: ${CALL_WHEN[mode]}`, y, 28, 17, COLOR.dim),
    text('Chỉ ghi nhớ, app không gọi điện.', y + 28, 28, 17, COLOR.dim),
    bottomSpace(y + 56),
  ]
}

const agoText = (ago) => (ago === null ? 'chưa ghi lần gọi' : ago === 0 ? 'gọi hôm nay' : ago === 1 ? 'gọi hôm qua' : `gọi ${ago} ngày trước`)

// One person. ago: days since the last call, or null.
export function buildCall({ person, ago, isNew, confirming }) {
  const due = ago === null ? 0 : person.every - ago
  const note = due > 0 ? `lần tới: còn ${daysText(due)}` : due === 0 ? 'nên gọi hôm nay' : `đã quá ${-due} ngày`
  const ops = [
    GLOW,
    title(isNew ? 'Thêm người' : 'Sửa'),
    ...stepper('who', WHO[person.who], 64, 0),
    ...stepper('every', `mỗi ${person.every} ngày`, 132, 0),
    ...stepper('ago', agoText(ago), 200, 0),
    text(note, 266, 30, 19, due < 0 ? COLOR.red : COLOR.accent, { x: 25, w: 340 }),
    button('Lưu', 75, 302, 240, 62, { save: true }),
  ]
  if (!isNew) ops.push(button(confirming ? 'Chạm lại để xóa' : 'Xóa', 75, 372, 240, 62, { remove: true }, COLOR.red))
  return [...ops, bottomSpace(isNew ? 364 : 434)]
}
