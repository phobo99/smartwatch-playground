// Pure functions that turn the state into draw operations for draw.js:
// { type: text | rect | arc | image | tap | button, ...position, action? }
// Design size 390x450, corner radius 86.
import { dayInfo, dayKey, HISTORY_DAYS, lastDays, LIMITS, shiftDay, SIZES, INTERVALS, streak, weekday } from './water.js'

export const COLOR = {
  main: 0xffffff, dim: 0x9a9aa2, accent: 0x5ee7ff, deep: 0x3b82f6, red: 0xff5a5f,
  row: 0x17171b, track: 0x2a2a30, ink: 0x03202c, press: 0x4a4a52,
}
export const SCREEN_H = 450
export const SCREENS = 4

const X = 36
const W = 318
const DAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

const text = (value, y, h, size, color, extra) =>
  ({ type: 'text', x: X, y, w: W, h, text: `${value}`, size, color, align: 'left', ...extra })
const center = (value, y, h, size, color, extra) => text(value, y, h, size, color, { align: 'center', ...extra })
const rect = (x, y, w, h, color, radius) => ({ type: 'rect', x, y, w, h, color, radius })
const button = (value, x, y, w, h, action, on) => ({ type: 'button', x, y, w, h, text: value, action, on: !!on })
const image = (src, x, y, w, h) => ({ type: 'image', src, x, y, w, h })
const glow = image('glow', 0, 0, 390, 230)
const title = (value) => center(value, 22, 38, 25, COLOR.main, { bold: true })
const note = (value, y, h) => center(value, y, h, 20, COLOR.dim, { wrap: true })

const pad = (n) => (n < 10 ? `0${n}` : `${n}`)
export const hm = (minute) => `${Math.floor(minute / 60)}:${pad(minute % 60)}`
const clock = (minute) => `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`
const hhmm = (ms) => clock(new Date(ms).getHours() * 60 + new Date(ms).getMinutes())
const dateText = (key) => `${DAYS[weekday(key)]} ${key.slice(8)}/${key.slice(5, 7)}`
export const everyText = (minutes) => `${minutes % 60 ? (minutes / 60).toFixed(1).replace('.', ',') : minutes / 60} giờ`
const liters = (ml) => (ml / 1000).toFixed(1).replace('.', ',')

function whenText(ms, now) {
  const key = dayKey(ms)
  if (key === dayKey(now)) return hhmm(ms)
  if (key === shiftDay(dayKey(now), 1)) return `mai ${hhmm(ms)}`
  return `${dateText(key)} ${hhmm(ms)}`
}

function row(label, value, y) {
  return [
    text(label, y, 34, 22, COLOR.dim, { w: 150 }),
    text(value, y, 34, 22, COLOR.main, { x: X + 130, w: W - 130, align: 'right', bold: true }),
  ]
}

// ---- Today: first screen of the page, and the swipe widget ----

const RING = { type: 'arc', x: 65, y: 18, w: 260, h: 260, line: 20 }
const KNOB = 28
const IN_RING = { x: 95, w: 200 }

// The gradient ring is an image. A dark arc hides the part still to drink,
// and a white knob marks how far today has come.
function ring(part) {
  const angle = Math.max(0, Math.min(1, part)) * 360
  const turn = (angle * Math.PI) / 180
  const r = (RING.w - RING.line) / 2
  const at = (c, offset) => Math.round(c + r * offset - KNOB / 2)
  return [
    image('ring', RING.x, RING.y, RING.w, RING.h),
    ...(angle < 360 ? [{ ...RING, from: Math.round(angle) - 90, to: 270, color: COLOR.track }] : []),
    rect(at(RING.x + RING.w / 2, Math.sin(turn)), at(RING.y + RING.h / 2, -Math.cos(turn)), KNOB, KNOB, COLOR.main, KNOB / 2),
  ]
}

// What the line under the buttons says: what is left, or the streak, and the next reminder.
function status(s, plan, now) {
  const today = dayInfo(s, dayKey(now))
  if (today.reached) return { value: `Đạt mục tiêu · chuỗi ${streak(s, now)} ngày`, color: COLOR.accent }
  const left = `còn ${today.goal - today.ml} ml`
  if (!s.cfg.remind) return { value: left, color: COLOR.dim }
  if (plan.denied) return { value: 'Nhắc uống: chưa cấp quyền', color: COLOR.red }
  if (plan.failed) return { value: 'Nhắc uống: lỗi đặt chuông', color: COLOR.red }
  const next = plan.times.find((t) => t > now)
  return { value: next ? `${left} · nhắc ${whenText(next, now)}` : left, color: COLOR.dim }
}

const addText = (s) => `+1 cốc · ${s.cfg.glass} ml`

export function buildToday(s, plan, now, isWidget) {
  const today = dayInfo(s, dayKey(now))
  const line = status(s, plan, now)
  const add = { add: true }
  return [
    glow,
    ...ring(today.ml / today.goal),
    center('Hôm nay', 70, 30, 20, COLOR.dim, IN_RING),
    center(today.ml, 96, 72, 60, COLOR.main, { ...IN_RING, bold: true }),
    center(`/ ${today.goal} ml`, 168, 30, 22, COLOR.dim, IN_RING),
    center(`${today.count} cốc`, 198, 30, 22, COLOR.accent, { ...IN_RING, bold: true }),
    // On the swipe widget everything but the button opens the app.
    ...(isWidget ? [{ type: 'tap', src: 'tap_full', x: 0, y: 0, w: 390, h: 450, action: { open: 'page/index' } }] : []),
    ...(isWidget || !today.count ? [button(addText(s), 66, 296, 258, 64, add, true)]
      : [button('Hoàn tác', X, 296, 106, 64, { undo: true }), button(addText(s), 152, 296, 202, 64, add, true)]),
    center(line.value, 372, 30, 20, line.color),
  ]
}

// ---- The glasses of one day ----

function timeline(s, key, rows) {
  const day = dayInfo(s, key)
  const marks = day.logs.map(([m]) => rect(X + Math.min(W - 4, Math.round((W * m) / 1440)), 98, 4, 20, COLOR.accent, 2))
  const list = [...day.logs].reverse()
  const shown = list.length > rows ? list.slice(0, rows - 1) : list
  return [
    center(`${day.count} cốc · ${day.ml}/${day.goal} ml`, 58, 30, 21, day.reached ? COLOR.accent : COLOR.dim),
    rect(X, 98, W, 20, COLOR.track, 6),
    ...marks,
    ...['0h', '6h', '12h', '18h', '24h'].map((label, i) =>
      text(label, 120, 24, 17, COLOR.dim, { x: X + Math.round((i * W) / 4) - [0, 26, 26, 26, 52][i], w: 52, align: i === 0 ? 'left' : i === 4 ? 'right' : 'center' })),
    ...(day.count ? [] : [center('Chưa uống cốc nào', 200, 40, 23, COLOR.dim)]),
    ...shown.flatMap(([m, ml], i) => {
      const y = 152 + i * 50
      return [
        rect(X, y, W, 44, COLOR.row, 20),
        rect(X + 16, y + 12, 6, 20, COLOR.accent, 3),
        text(clock(m), y, 44, 22, COLOR.main, { x: X + 36, w: 120, bold: true }),
        text(`${ml} ml`, y, 44, 22, COLOR.dim, { x: X + 160, w: W - 180, align: 'right' }),
      ]
    }),
    ...(list.length > rows ? [center(`+${list.length - shown.length} cốc sớm hơn`, 152 + shown.length * 50, 44, 20, COLOR.dim)] : []),
  ]
}

export function buildDay(s, key, now) {
  const today = dayKey(now)
  return [
    glow,
    title(key === today ? 'Hôm nay' : dateText(key)),
    ...timeline(s, key, 4),
    ...(key > shiftDay(today, 1 - HISTORY_DAYS) ? [button('Trước', X, 372, 152, 60, { day: shiftDay(key, -1) })] : []),
    ...(key < today ? [button('Sau', X + 166, 372, 152, 60, { day: shiftDay(key, 1) })] : []),
  ]
}

// ---- 7 days ----

const CHART = { y: 62, h: 190, bars: 124, col: 45 }

function weekOps(s, now) {
  const today = dayKey(now)
  const week = lastDays(s, now, 7)
  const max = Math.max(Math.round(s.cfg.goal * 1.2), ...week.map((d) => d.ml))
  const base = CHART.y + 28 + CHART.bars
  const chart = week.flatMap((d, i) => {
    const x = 37 + i * CHART.col
    const h = d.ml ? Math.max(8, Math.round((CHART.bars * d.ml) / max)) : 3
    const cell = { x, w: CHART.col }
    return [
      center(d.ml ? liters(d.ml) : '', base - h - 28, 28, 19, COLOR.dim, cell),
      rect(x + 8, base - h, 29, h, d.reached ? COLOR.accent : d.ml ? COLOR.deep : COLOR.track, d.ml ? 8 : 1),
      center(DAYS[weekday(d.key)], base + 4, 30, 20, d.key === today ? COLOR.main : COLOR.dim, cell),
      { type: 'tap', src: 'tap_col', x, y: CHART.y, w: CHART.col, h: CHART.h, action: { open: 'page/day', params: d.key } },
    ]
  })
  const goalAt = base - Math.round((CHART.bars * s.cfg.goal) / max)
  const average = Math.round(week.reduce((n, d) => n + d.ml, 0) / 7)
  return [
    title('7 ngày'),
    ...chart,
    rect(37, goalAt, 7 * CHART.col, 2, COLOR.dim, 1),
    ...row('Chuỗi ngày', `${streak(s, now)} ngày`, 262),
    ...row('Trung bình', `${average} ml`, 296),
    ...row('Đạt mục tiêu', `${week.filter((d) => d.reached).length}/7 ngày`, 330),
  ]
}

// ---- Settings ----

export const remindText = (cfg) => (cfg.remind ? `mỗi ${everyText(cfg.every)}` : 'tắt')

function menuOps({ cfg }) {
  const items = [
    ['Mục tiêu', `${cfg.goal} ml`, 'goal', 'target'],
    ['Cỡ cốc', `${cfg.glass} ml`, 'glass', 'glass'],
    ['Nhắc uống', remindText(cfg), 'remind', 'bell'],
    ['Giờ thức', `${hm(cfg.from)}-${hm(cfg.to)}`, 'hours', 'sun'],
  ]
  return [
    title('Cài đặt'),
    ...items.flatMap(([label, value, params, icon], i) => {
      const x = 36 + (i % 2) * 163
      const y = 82 + Math.floor(i / 2) * 152
      const inside = { x: x + 6, w: 143 }
      return [
        rect(x, y, 155, 144, COLOR.row, 26),
        image(`ic_${icon}`, x + 57, y + 16, 40, 40),
        center(label, y + 64, 34, 22, COLOR.main, { ...inside, bold: true }),
        center(value, y + 98, 30, 19, COLOR.dim, inside),
        { type: 'tap', src: 'tap_tile', x, y, w: 155, h: 144, action: { open: 'page/settings', params } },
      ]
    }),
  ]
}

function stepper(cfg, key, label, value, y) {
  const { min, max } = LIMITS[key]
  const side = (name, x, by, active) => (active ? [button(name, x, y, 68, 66, { step: { key, by } })] : [])
  return [
    ...side('-', 30, -1, cfg[key] > min),
    center(label, y + 2, 28, 20, COLOR.dim, { x: 102, w: 186 }),
    center(value, y + 28, 36, 25, COLOR.main, { x: 102, w: 186, bold: true }),
    ...side('+', 292, 1, cfg[key] < max),
  ]
}

function remindOps(cfg, plan, now) {
  const next = plan.times.find((t) => t > now)
  let state = []
  if (cfg.remind && plan.denied) {
    state = [center('Chưa được cấp quyền nhắc', 342, 28, 20, COLOR.red), button('Cấp quyền', 75, 376, 240, 60, { ask: true })]
  } else if (cfg.remind && plan.failed) {
    state = [center('Đồng hồ không cho đặt nhắc', 342, 28, 20, COLOR.red)]
  } else if (cfg.remind && next) {
    state = [center(`Lần nhắc tới: ${whenText(next, now)}`, 342, 28, 20, COLOR.accent)]
  }
  return [
    glow,
    title('Nhắc uống nước'),
    button(cfg.remind ? 'Nhắc: bật' : 'Nhắc: tắt', X, 66, W, 70, { set: { remind: !cfg.remind } }, cfg.remind),
    center('Nhắc sau mỗi', 146, 28, 20, COLOR.dim),
    ...INTERVALS.map((every, i) => button(everyText(every), X + i * 109, 176, 100, 66, { set: { every } }, cfg.every === every)),
    note(`Chỉ nhắc từ ${hm(cfg.from)} đến ${hm(cfg.to)}, khi chưa uống trong khoảng đó và chưa đạt mục tiêu.`, 254, 84),
    ...state,
  ]
}

// kind: goal | glass | remind | hours
export function buildSettings(kind, s, plan, now) {
  const { cfg } = s
  if (kind === 'goal') {
    return [
      glow,
      title('Mục tiêu mỗi ngày'),
      ...stepper(cfg, 'goal', 'Lượng nước', `${cfg.goal} ml`, 150),
      center(`khoảng ${Math.ceil(cfg.goal / cfg.glass)} cốc ${cfg.glass} ml`, 240, 32, 20, COLOR.dim),
    ]
  }
  if (kind === 'glass') {
    return [
      glow,
      title('Cỡ cốc'),
      ...SIZES.map((ml, i) =>
        button(`${ml} ml`, i % 2 ? 199 : 36, 80 + Math.floor(i / 2) * 90, 155, 76, { set: { glass: ml } }, cfg.glass === ml)),
      note('Nút +1 cốc và widget thêm đúng lượng này.', 272, 60),
    ]
  }
  if (kind === 'remind') return remindOps(cfg, plan, now)
  return [
    glow,
    title('Giờ thức'),
    ...stepper(cfg, 'from', 'Bắt đầu', hm(cfg.from), 100),
    ...stepper(cfg, 'to', 'Kết thúc', hm(cfg.to), 200),
    note('Chỉ nhắc uống nước trong khoảng này.', 300, 60),
  ]
}

// ---- Page of snapping screens ----

// Puts screens under each other, with page dots on the right edge.
function stack(screens) {
  const top = 225 - screens.length * 9 + 5
  return screens.flatMap((ops, i) => [
    ...ops,
    ...screens.map((_, n) => rect(376, top + n * 18, 8, 8, n === i ? COLOR.accent : COLOR.track, 4)),
  ].map((op) => ({ ...op, y: op.y + i * SCREEN_H })))
}

export const buildMain = (s, plan, now) => stack([
  buildToday(s, plan, now),
  [glow, title('Các cốc hôm nay'), ...timeline(s, dayKey(now), 5)],
  [glow, ...weekOps(s, now)],
  [glow, ...menuOps(s)],
])
