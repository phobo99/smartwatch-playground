// Pure functions that turn the state into draw operations for draw.js:
// { type: text | rect | image | tap | button, ...position, action? }
// Design size 390x450, corner radius 86.
import {
  BOOK, bookSummary, dayKey, doneCount, entryOf, habitOf, heatMap, isCount, isDone, MAX_ACTIVE, monthRate,
  REMINDER, shiftDay, shortName, streaks, todayList, valueOf, weekday, weekGrid, CATALOG, activeOf,
} from './habits.js'
import { timeText } from './remind.js'

export const COLOR = {
  main: 0xffffff, dim: 0x9a9aa2, accent: 0x6bdc67, lime: 0xa3e635, red: 0xff5a5f, row: 0x17171b, track: 0x2a2a30,
  ink: 0x06210f, press: 0x4a4a52, part: 0x2f6b45, future: 0x111114,
}
export const SCREEN_H = 450
export const MAIN_SCREENS = 3
export const HABIT_SCREENS = 2
export const BOOK_SCREENS = 2

const X = 36
const W = 318
const DAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
const MONDAY_FIRST = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

const text = (value, y, h, size, color, extra) =>
  ({ type: 'text', x: X, y, w: W, h, text: `${value}`, size, color, align: 'left', ...extra })
const center = (value, y, h, size, color, extra) => text(value, y, h, size, color, { align: 'center', ...extra })
const rect = (x, y, w, h, color, radius) => ({ type: 'rect', x, y, w, h, color, radius })
const button = (value, x, y, w, h, action, on) => ({ type: 'button', x, y, w, h, text: value, action, on: !!on })
const image = (src, x, y, w, h) => ({ type: 'image', src, x, y, w, h })
const tapArea = (src, x, y, w, h, action) => ({ type: 'tap', src, x, y, w, h, action })
const glow = image('glow', 0, 0, 390, 230)
const title = (value, y = 22) => center(value, y, 38, 25, COLOR.main, { bold: true })
const note = (value, y, h, color = COLOR.dim) => center(value, y, h, 19, color, { wrap: true })

export const dateText = (day) => `${DAYS[weekday(day)]} ${day.slice(8)}/${day.slice(5, 7)}`
const amount = (value, h) => `${value} ${h.unit}`

function bar(x, y, w, h, part, color) {
  const width = Math.round(w * Math.min(1, part))
  return [rect(x, y, w, h, COLOR.track, h / 2), rect(x, y, Math.max(h, width), h, part > 0 ? color : COLOR.track, h / 2)]
}

function row(label, value, y, color = COLOR.main) {
  return [
    text(label, y, 34, 21, COLOR.dim, { w: 120 }),
    text(value, y, 34, 21, color, { x: X + 110, w: W - 110, align: 'right', bold: true }),
  ]
}

function stepper(label, value, y, action, canDown, canUp) {
  return [
    ...(canDown ? [button('-', 30, y, 68, 66, { ...action, by: -1 }, false)] : []),
    center(label, y + 2, 28, 19, COLOR.dim, { x: 102, w: 186 }),
    center(value, y + 28, 36, 24, COLOR.main, { x: 102, w: 186, bold: true }),
    ...(canUp ? [button('+', 292, y, 68, 66, { ...action, by: 1 }, false)] : []),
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

// ---- Today: tiles that tick with one tap (main page and swipe widget) ----

const TILE = { w: 155, h: 104, gap: 8, top: 88 }

function tile(item, x, y, w) {
  const { habit, value, target, done } = item
  const wide = w > TILE.w
  const ink = done ? COLOR.ink : COLOR.main
  const sub = isCount(habit) ? `${value}/${target} ${habit.unit}` : done ? 'xong' : 'chưa xong'
  const icon = image(`hb_${habit.icon}_${done ? 'ink' : 'acc'}`, wide ? x + 18 : x + 14, wide ? y + 34 : y + 14, 36, 36)
  const tx = wide ? x + 70 : x + 14
  const tw = wide ? w - 70 - 54 : w - 28
  const ops = [
    image(`${wide ? 'wide' : 'tile'}_${done ? 'on' : 'off'}`, x, y, w, TILE.h),
    icon,
    text(wide ? habit.name : shortName(habit), wide ? y + 18 : y + 52, 30, 20, ink, { x: tx, w: tw, bold: true }),
    text(sub, wide ? y + 50 : y + 78, 24, 17, done ? COLOR.ink : COLOR.dim, { x: tx, w: tw }),
  ]
  if (done) ops.push(image('ic_check_ink', x + w - 42, wide ? y + 38 : y + 18, 28, 28))
  else if (isCount(habit)) {
    ops.push(...(wide ? bar(tx, y + 80, tw, 8, value / target, COLOR.accent) : bar(x + 62, y + 28, w - 76, 8, value / target, COLOR.accent)))
  }
  ops.push(tapArea(wide ? 'tap_wide' : 'tap_tile', x, y, w, TILE.h, { tap: habit.id }))
  return ops
}

function addTile(x, y, w) {
  return [
    image(w > TILE.w ? 'wide_off' : 'tile_off', x, y, w, TILE.h),
    image('ic_plus_acc', x + w / 2 - 18, y + 16, 36, 36),
    center('Thêm', y + 58, 30, 20, COLOR.main, { x, w, bold: true }),
    tapArea(w > TILE.w ? 'tap_wide' : 'tap_tile', x, y, w, TILE.h, { open: 'page/manage' }),
  ]
}

// Two per row; an odd last one takes the whole row.
function grid(items) {
  return items.flatMap((draw, i) => {
    const y = TILE.top + Math.floor(i / 2) * (TILE.h + TILE.gap)
    const last = i === items.length - 1 && i % 2 === 0
    return draw(last ? X : X + (i % 2) * (TILE.w + TILE.gap), y, last ? W : TILE.w)
  })
}

export function buildToday(s, now, isWidget) {
  const today = dayKey(now)
  const list = todayList(s, today)
  const done = doneCount(list)
  const head = [
    title(isWidget ? 'Thói quen' : 'Hôm nay'),
    center(list.length ? `${dateText(today)} · xong ${done}/${list.length}` : dateText(today), 56, 28, 19,
      list.length && done === list.length ? COLOR.accent : COLOR.dim),
  ]
  const open = tapArea('tap_full', 0, 0, 390, 450, { open: 'page/index' })
  if (!list.length) {
    const hint = isWidget ? 'Chạm để mở app và chọn tối đa 5 thói quen.' : 'Chọn tối đa 5 thói quen từ danh sách có sẵn.'
    return [
      ...(isWidget ? [glow, open] : []),
      ...head,
      image('hb_book_acc', 177, 118, 36, 36),
      note(hint, 168, 64),
      ...(isWidget ? [] : addTile(X, 250, W)),
    ]
  }
  const items = list.map((item) => (x, y, w) => tile(item, x, y, w))
  if (!isWidget && list.length < MAX_ACTIVE) items.push(addTile)
  return [...(isWidget ? [glow, open] : []), ...head, ...grid(items)]
}

// ---- Week: every habit over the last 7 days ----

const CELL = { x: 82, size: 32, pitch: 40, top: 92, row: 60 }

function cellColor(c) {
  if (c.done) return COLOR.accent
  return c.ratio > 0 ? COLOR.part : COLOR.track
}

function weekOps(s, now) {
  const today = dayKey(now)
  const week = weekGrid(s, today)
  if (!week.rows.length) return [title('7 ngày qua'), note('Chưa có thói quen nào.', 160, 60)]
  const percent = Math.round((100 * week.done) / week.total)
  return [
    title('7 ngày qua'),
    ...week.days.map((day, i) => center(DAYS[weekday(day)], 62, 26, 16, day === today ? COLOR.main : COLOR.dim,
      { x: CELL.x + i * CELL.pitch - 4, w: CELL.pitch, bold: day === today })),
    ...week.rows.flatMap((r, n) => {
      const y = CELL.top + n * CELL.row
      return [
        image(`hb_${r.habit.icon}_acc`, X, y + 12, 36, 36),
        ...r.cells.map((c, i) => rect(CELL.x + i * CELL.pitch, y + 14, CELL.size, CELL.size, cellColor(c), 8)),
        tapArea('tap_row', X, y, W, CELL.row, { open: 'page/habit', params: r.habit.id }),
      ]
    }),
    center(`${week.done}/${week.total} lượt · ${percent}%`, CELL.top + week.rows.length * CELL.row + 6, 28, 19, COLOR.dim),
  ]
}

// ---- Menu ----

function reminderValue(s, plan) {
  if (!s.reminder.on) return 'tắt'
  return plan && plan.error ? 'lỗi' : timeText(s.reminder)
}

function menuOps(s, now, plan) {
  const book = bookSummary(s, now)
  const items = [
    ['Thói quen', `${s.active.length}/${MAX_ACTIVE}`, 'page/manage', 'list'],
    ['Nhắc nhở', reminderValue(s, plan), 'page/reminder', 'bell'],
    ['Sách năm nay', `${book.finished}/${book.goal} cuốn`, 'page/book', 'book'],
  ]
  return [
    title('Cài đặt'),
    ...items.flatMap(([label, value, url, icon], i) => {
      const wide = i === 2
      const x = wide ? X : X + i * 163
      const y = wide ? 234 : 82
      const w = wide ? W : 155
      const red = value === 'lỗi'
      return [
        rect(x, y, w, 144, COLOR.row, 26),
        image(`ic_${icon}`, x + w / 2 - 20, y + 16, 40, 40),
        center(label, y + 64, 34, 21, COLOR.main, { x: x + 6, w: w - 12, bold: true }),
        center(value, y + 98, 30, 19, red ? COLOR.red : COLOR.dim, { x: x + 6, w: w - 12 }),
        tapArea(wide ? 'tap_menu_wide' : 'tap_menu', x, y, w, 144, { open: url }),
      ]
    }),
  ]
}

export const buildMain = (s, now, plan) => stack([buildToday(s, now), weekOps(s, now), menuOps(s, now, plan)])

// ---- Habit detail: stats, then today/yesterday ----

const HEAT = { x: 51, pitch: 42, cell: 36, top: 170, rowPitch: 40, h: 34 }

function heatColor(c) {
  if (c.future) return COLOR.future
  if (c.done) return COLOR.accent
  return c.ratio > 0 ? COLOR.part : COLOR.track
}

function statsOps(s, id, now) {
  const h = habitOf(id)
  const today = dayKey(now)
  const { current, best } = streaks(s, id, today)
  const month = monthRate(s, id, today)
  const cells = heatMap(s, id, today)
  return [
    title(h.name),
    text(current, 60, 54, 44, current ? COLOR.accent : COLOR.main, { w: 150, bold: true }),
    text('ngày liên tiếp', 112, 24, 17, COLOR.dim, { w: 150 }),
    text(best, 60, 54, 44, COLOR.main, { x: 204, w: 150, align: 'right', bold: true }),
    text('dài nhất', 112, 24, 17, COLOR.dim, { x: 204, w: 150, align: 'right' }),
    ...MONDAY_FIRST.map((d, i) => center(d, 144, 24, 16, COLOR.dim, { x: HEAT.x + i * HEAT.pitch - 3, w: HEAT.pitch })),
    ...cells.flatMap((c, i) => {
      const x = HEAT.x + (i % 7) * HEAT.pitch
      const y = HEAT.top + Math.floor(i / 7) * HEAT.rowPitch
      return [
        ...(c.today ? [rect(x - 3, y - 3, HEAT.cell + 6, HEAT.h + 6, COLOR.main, 11)] : []),
        rect(x, y, HEAT.cell, HEAT.h, heatColor(c), 8),
      ]
    }),
    center(`Tháng ${Number(today.slice(5, 7))}: ${month.done}/${month.days} ngày · ${month.percent}%`, 372, 30, 20, COLOR.main),
  ]
}

function logOps(s, id, now, day) {
  const h = habitOf(id)
  const a = activeOf(s, id)
  const today = dayKey(now)
  const yesterday = shiftDay(today, -1)
  const e = entryOf(s, day, id)
  const value = valueOf(e)
  const pills = [
    button('Hôm nay', X, 66, 152, 60, { day: today }, day === today),
    button('Hôm qua', X + 166, 66, 152, 60, { day: yesterday }, day === yesterday),
  ]
  if (!a) return [title(h.name), note('Thói quen này đang tắt. Thêm lại trong Cài đặt để ghi tiếp.', 150, 90)]
  if (!isCount(h)) {
    const done = isDone(e)
    return [
      title(h.name),
      ...pills,
      button(done ? 'Đã xong' : 'Đánh dấu xong', X, 150, W, 90, { set: { id, day, value: done ? 0 : 1 } }, done),
      note(done ? 'Chạm lần nữa để bỏ đánh dấu.' : `${dateText(day)} chưa xong.`, 256, 56),
    ]
  }
  const target = Array.isArray(e) ? e[1] : a.target
  const reached = value >= target
  return [
    title(h.name),
    ...pills,
    ...stepper(`Đã làm ${dateText(day)}`, `${value}/${target} ${h.unit}`, 144, { value: { id, day, value, step: h.step } }, value > 0, true),
    ...stepper('Mục tiêu mỗi ngày', amount(a.target, h), 228, { target: { id, target: a.target, step: h.step } },
      a.target > h.step, a.target < h.max),
    center(reached ? 'Đạt mục tiêu' : `Chạm ô ở Hôm nay: +${h.step} ${h.unit}`, 312, 30, 19, reached ? COLOR.accent : COLOR.dim),
  ]
}

export const buildHabit = (s, id, now, day) => (habitOf(id)
  ? stack([statsOps(s, id, now), logOps(s, id, now, day || dayKey(now))])
  : stack([[title('Không tìm thấy')], []]))

// ---- Choose habits (free scrolling page) ----

const ITEM = { top: 96, h: 70, gap: 8 }

export function buildManage(s) {
  const full = s.active.length >= MAX_ACTIVE
  const end = ITEM.top + CATALOG.length * (ITEM.h + ITEM.gap)
  return [
    glow,
    title('Chọn thói quen'),
    center(full ? `Đủ ${MAX_ACTIVE}/${MAX_ACTIVE} · bỏ bớt để đổi` : `${s.active.length}/${MAX_ACTIVE} · chạm để thêm hoặc bỏ`, 58, 28, 18,
      full ? COLOR.accent : COLOR.dim),
    ...CATALOG.flatMap((h, i) => {
      const y = ITEM.top + i * (ITEM.h + ITEM.gap)
      const on = !!activeOf(s, h.id)
      const kind = isCount(h) ? `đếm, ${amount(on ? activeOf(s, h.id).target : h.target, h)}/ngày` : 'có / không'
      return [
        rect(X, y, W, ITEM.h, COLOR.row, 20),
        ...(on ? [rect(X, y + 14, 6, ITEM.h - 28, COLOR.accent, 3)] : []),
        image(`hb_${h.icon}_acc`, X + 16, y + 17, 36, 36),
        text(h.name, y + 8, 30, 20, on || !full ? COLOR.main : COLOR.dim, { x: X + 64, w: 200, bold: true }),
        text(kind, y + 38, 24, 17, COLOR.dim, { x: X + 64, w: 200 }),
        ...(on ? [image('ic_check_acc', X + W - 44, y + 21, 28, 28)] : full ? [] : [image('ic_plus_dim', X + W - 44, y + 21, 28, 28)]),
        tapArea('tap_item', X, y, W, ITEM.h, { toggle: h.id }),
      ]
    }),
    // Tall, so the last row can scroll clear of the rounded corners.
    note('Bỏ đi vẫn giữ lịch sử 120 ngày.', end + 6, 70),
  ]
}

// ---- Reminder ----

export function buildReminder(s, plan, refused) {
  const r = s.reminder
  let status = r.on ? `Nhắc lúc ${timeText(r)} nếu còn việc chưa xong, cả khi app đóng.` : 'Tắt. Bật để được nhắc mỗi ngày.'
  let color = COLOR.dim
  if (refused || (r.on && plan.error === 'denied')) {
    status = 'Chưa có quyền chuông và thông báo. Bật lại để được hỏi.'
    color = COLOR.red
  } else if (r.on && plan.error === 'refused') {
    status = 'Đồng hồ không đặt được chuông. Thử tắt rồi bật lại.'
    color = COLOR.red
  }
  const { hour, minute } = REMINDER
  return [
    glow,
    title('Nhắc nhở'),
    button(r.on ? 'Nhắc mỗi ngày: bật' : 'Nhắc mỗi ngày: tắt', X, 68, W, 66, { on: !r.on }, r.on),
    ...stepper('Giờ', `${r.hour < 10 ? '0' : ''}${r.hour}`, 148, { hour: { step: hour.step } }, true, true),
    ...stepper('Phút', `${r.minute < 10 ? '0' : ''}${r.minute}`, 226, { minute: { step: minute.step } }, true, true),
    note(status, 300, 60, color),
    button('Thử thông báo', 75, 364, 240, 60, { test: true }),
  ]
}

// ---- Yearly reading goal ----

const fixed = (n) => (n >= 10 || n === 0 ? `${Math.round(n)}` : n.toFixed(1))

function bookOps(s, now) {
  const b = bookSummary(s, now)
  const met = b.finished >= b.goal
  return [
    title(`Sách năm ${b.year}`),
    text(`${b.finished}/${b.goal}`, 58, 60, 46, met ? COLOR.accent : COLOR.main, { w: 200, bold: true }),
    text('cuốn xong', 72, 32, 20, COLOR.dim, { x: X + 206, w: W - 206, align: 'right' }),
    ...bar(X, 124, W, 12, b.finished / b.goal, COLOR.accent),
    ...(b.reading ? [
      ...row('Đã đọc', `${b.read} trang`, 146),
      ...row('Trung bình', `${fixed(b.average)} trang/ngày`, 180),
      ...row('Cần đọc', met ? 'đã đạt' : b.needed ? `${b.needed} trang/ngày` : 'đủ trang', 214, met || !b.needed ? COLOR.accent : COLOR.main),
      ...row('Dự kiến', `${b.forecast} cuốn/năm`, 248),
    ] : [note('Thêm thói quen "Đọc sách" để đếm trang mỗi ngày.', 156, 90)]),
    ...(b.finished > 0 ? [button('-', X, 300, 68, 62, { finished: -1 })] : []),
    button('Xong 1 cuốn', X + 80, 300, W - 80, 62, { finished: 1 }, true),
    center('vuốt lên để đổi mục tiêu', 372, 28, 18, COLOR.dim),
  ]
}

function bookGoalOps(s) {
  const { goal, pages } = s.book
  return [
    title('Mục tiêu đọc'),
    ...stepper('Mỗi năm', `${goal} cuốn`, 80, { goal: { step: BOOK.goal.step } }, goal > BOOK.goal.min, goal < BOOK.goal.max),
    ...stepper('Mỗi cuốn khoảng', `${pages} trang`, 170, { pages: { step: BOOK.pages.step } }, pages > BOOK.pages.min, pages < BOOK.pages.max),
    center(`= ${goal * pages} trang/năm`, 254, 30, 20, COLOR.accent),
    note('Trang đọc lấy từ thói quen Đọc sách; đọc xong cuốn nào thì bấm "Xong 1 cuốn".', 292, 90),
  ]
}

export const buildBook = (s, now) => stack([bookOps(s, now), bookGoalOps(s)])
