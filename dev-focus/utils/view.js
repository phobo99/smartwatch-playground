// Pure functions that turn the state into draw operations for draw.js:
// { type: text | rect | arc | image | tap | button, ...position, action? }
// Design size 390x450, corner radius 86.
import * as walk from './exercise.js'
import { AREAS, ROUTINES } from './exercise.js'
import { breakMove, CHAIN, EXTRA_MIN, LABELS, LIMITS, moveCounts, PRESETS, progress, secondsLeft } from './pomodoro.js'
import { currentStreak, dayKey, dayStats, HISTORY_DAYS, lastDays, shiftDay, totals, weekday } from './stats.js'

export const COLOR = {
  main: 0xffffff, dim: 0x9a9aa2, accent: 0xff7a55, rest: 0x4be0b0, red: 0xff5a5f, row: 0x17171b, track: 0x2a2a30, ink: 0x1c0a06, press: 0x4a4a52,
}
export const SCREEN_H = 450
export const SCREENS = 4
export const TIME_SCREENS = 2

const X = 36
const W = 318
const PHASE = { work: 'Làm việc', break: 'Giải lao', long: 'Nghỉ dài' }
const DAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
export const VIBRATIONS = ['Mặc định', 'Bíp', 'Chim hót', 'Trống', 'Nhẹ', 'Gấp']

const text = (value, y, h, size, color, extra) =>
  ({ type: 'text', x: X, y, w: W, h, text: `${value}`, size, color, align: 'left', ...extra })
const center = (value, y, h, size, color, extra) => text(value, y, h, size, color, { align: 'center', ...extra })
const rect = (x, y, w, h, color, radius) => ({ type: 'rect', x, y, w, h, color, radius })
const button = (value, x, y, w, h, action, on) => ({ type: 'button', x, y, w, h, text: value, action, on: !!on })
const image = (src, x, y, w, h) => ({ type: 'image', src, x, y, w, h })
const glow = image('glow', 0, 0, 390, 230)
const title = (value) => center(value, 22, 38, 25, COLOR.main, { bold: true })

const pad = (n) => (n < 10 ? `0${n}` : `${n}`)
const hhmm = (ms) => `${pad(new Date(ms).getHours())}:${pad(new Date(ms).getMinutes())}`
const mmss = (seconds) => `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`
const dateText = (day) => `${DAYS[weekday(day)]} ${day.slice(8)}/${day.slice(5, 7)}`

export function minutesText(minutes) {
  if (minutes < 60) return `${minutes} phút`
  const rest = minutes % 60
  return `${Math.floor(minutes / 60)} giờ${rest ? ` ${rest} phút` : ''}`
}

// For narrow places: 2h30
const shortTime = (minutes) =>
  (minutes < 60 ? `${minutes} phút` : `${Math.floor(minutes / 60)}h${minutes % 60 ? pad(minutes % 60) : ''}`)

function bar(x, y, w, h, part, color) {
  const width = Math.round(w * Math.min(1, part))
  return [rect(x, y, w, h, COLOR.track, h / 2), rect(x, y, Math.max(h, width), h, part > 0 ? color : COLOR.track, h / 2)]
}

function row(label, value, y, color = COLOR.main) {
  return [
    text(label, y, 34, 22, COLOR.dim, { w: 130 }),
    text(value, y, 34, 22, color, { x: X + 110, w: W - 110, align: 'right', bold: true }),
  ]
}

// ---- Timer: first screen of the page, and the whole swipe widget ----

const RING = { type: 'arc', x: 56, y: 14, w: 278, h: 278, line: 18 }
// The ring of the exercise screen has its own, smaller image.
const MOVE_RING = { type: 'arc', x: 95, y: 92, w: 200, h: 200, line: 14 }
const KNOB = 26

// The gradient ring is an image. A dark arc hides the part that is still to come,
// and a white knob marks the present.
function ring(part, src, geo = RING, knob = KNOB) {
  const angle = Math.max(0, Math.min(1, part)) * 360
  const turn = (angle * Math.PI) / 180
  const r = (geo.w - geo.line) / 2
  const at = (center, offset) => Math.round(center + r * offset - knob / 2)
  return [
    image(src, geo.x, geo.y, geo.w, geo.h),
    { ...geo, from: Math.min(269, Math.round(angle) - 90), to: 270, color: COLOR.track },
    rect(at(geo.x + geo.w / 2, Math.sin(turn)), at(geo.y + geo.h / 2, -Math.cos(turn)), knob, knob, COLOR.main, knob / 2),
  ]
}

// The font's digits differ in width, so each gets its own box and the time does not shake.
function digits(value, y, size, color, h = 86) {
  const w = Math.round(size * 0.7)
  const gap = Math.round(size * 0.32)
  const total = (value.length - 1) * w + gap
  let x = Math.round(195 - total / 2)
  return [...value].map((c) => {
    const op = center(c, y, h, size, color, { x, w: c === ':' ? gap : w, bold: true })
    x += op.w
    return op
  })
}

function controls(s) {
  const third = (i, name, action) => button(name, X + i * 109, 370, 100, 62, action)
  const skip = { timer: 'skip' }
  if (s.status === 'running') {
    return [
      third(0, 'Dừng', { timer: 'pause' }), third(1, `+${EXTRA_MIN} phút`, { timer: 'extend' }), third(2, 'Bỏ qua', skip),
    ]
  }
  if (s.status === 'paused') {
    return [third(0, 'Tiếp', { timer: 'resume' }), third(1, 'Huỷ', { timer: 'stop' }), third(2, 'Bỏ qua', skip)]
  }
  if (s.phase === 'work') return [button('Bắt đầu', X, 370, W, 62, { timer: 'start' }, true)]
  return [button('Nghỉ', X, 370, 205, 62, { timer: 'start' }, true), third(2, 'Bỏ qua', skip)]
}

export function buildTimer(s, now, isWidget) {
  const { cfg } = s
  const work = s.phase === 'work'
  const today = dayStats(s.days, dayKey(now))
  // While working, show the session being done; while resting, how many are done.
  const position = Math.min(cfg.every, s.cycle + (s.phase === 'work' ? 1 : 0))
  const time = mmss(secondsLeft(s, now))
  const sub = { running: `đến ${hhmm(s.end)}`, paused: 'đang dừng', idle: 'sẵn sàng' }[s.status]
  const inRing = { x: 85, w: 220 }
  const side = { x: 196, w: 158, align: 'right' }
  // A break shows its exercise where the label is during work.
  const move = breakMove(s)
  const moved = move >= 0 && s.moved === s.breakNo
  const moveText = move < 0 ? '' : moved ? 'Đã tập' : `Tập ${ROUTINES[move].name.toLowerCase()}`
  const corner = move >= 0 ? button(moveText, X, 302, 150, 60, { open: 'page/exercise' }, !moved)
    : button(`# ${LABELS[s.label]}`, X, 302, 150, 60, { open: 'page/label' })
  return [
    ...(isWidget ? [glow] : []),
    ...ring(progress(s, now), work ? 'ring_work' : 'ring_rest'),
    center(PHASE[s.phase], 60, 36, 24, work ? COLOR.accent : COLOR.rest, { ...inRing, bold: true }),
    ...digits(time, 96, time.length > 5 ? 56 : 68, s.status === 'paused' ? COLOR.dim : COLOR.main),
    center(sub, 184, 32, 22, COLOR.main, inRing),
    center(`phiên ${position}/${cfg.every}`, 218, 30, 21, COLOR.dim, inRing),
    // On the swipe widget the whole area above the buttons opens the app.
    isWidget ? { type: 'tap', src: 'tap_full', x: 0, y: 0, w: 390, h: 292, action: { open: move >= 0 && !moved ? 'page/exercise' : 'page/index' } }
      : corner,
    text(`${today.count}/${cfg.goal} phiên`, 300, 34, 25, today.count >= cfg.goal ? COLOR.rest : COLOR.main, { ...side, bold: true }),
    text(s.noAlarm ? 'lỗi đặt chuông' : minutesText(today.minutes), 334, 28, 20, s.noAlarm ? COLOR.red : COLOR.dim, side),
    ...(isWidget ? [move >= 0 ? text(moveText, 316, 34, 24, COLOR.rest, { w: 158, bold: true })
      : text(`# ${LABELS[s.label]}`, 316, 34, 24, COLOR.accent, { w: 150 })] : []),
    ...controls(s),
  ]
}

// ---- Statistics ----

const goalText = (count, goal) => (count >= goal ? 'đạt mục tiêu' : `còn ${goal - count} phiên`)
const percent = (count, goal) => `${Math.round((100 * count) / goal)}%`

// Up to five lines, 36 px each.
function split(stats, y) {
  if (!stats.count) return [center('Chưa có phiên nào', y + 40, 40, 24, COLOR.dim)]
  return stats.labels.flatMap((l, i) => [
    text(LABELS[l.label], y + i * 36, 32, 21, COLOR.main, { w: 84 }),
    ...bar(X + 88, y + 10 + i * 36, 100, 12, l.minutes / stats.minutes, COLOR.accent),
    text(`${l.count} · ${shortTime(l.minutes)}`, y + i * 36, 32, 20, COLOR.dim, { x: X + 192, w: W - 192, align: 'right' }),
  ])
}

function todayOps(s, now) {
  const today = dayStats(s.days, dayKey(now))
  const { goal } = s.cfg
  return [
    title('Hôm nay'),
    text(`${today.count}/${goal}`, 58, 62, 48, today.count >= goal ? COLOR.rest : COLOR.main, { w: 150, bold: true }),
    text(minutesText(today.minutes), 62, 32, 23, COLOR.main, { x: X + 150, w: W - 150, align: 'right', bold: true }),
    text('tập trung', 92, 28, 20, COLOR.dim, { x: X + 130, w: W - 130, align: 'right' }),
    ...bar(X, 130, W, 14, today.count / goal, today.count >= goal ? COLOR.rest : COLOR.accent),
    text(`${percent(today.count, goal)} · ${goalText(today.count, goal)}`, 150, 30, 20, COLOR.dim),
    ...split(today, 194),
    ...(s.cfg.move || s.moves[dayKey(now)] ? moveRow(s, now) : []),
  ]
}

function moveRow(s, now) {
  const { today, week } = moveCounts(s, now)
  return [center(`Bài tập hôm nay ${today} · tuần ${week}`, 382, 30, 20, COLOR.rest)]
}

const CHART = { y: 62, h: 190, bars: 124, col: 45 }

function weekOps(s, now) {
  const today = dayKey(now)
  const month = lastDays(s.days, today, 30)
  const week = month.slice(-7)
  const max = Math.max(60, ...week.map((d) => d.minutes))
  const all = totals(month)
  const chart = week.flatMap((d, i) => {
    const x = 37 + i * CHART.col
    const h = d.count ? Math.max(8, Math.round((CHART.bars * d.minutes) / max)) : 3
    const base = CHART.y + 28 + CHART.bars
    const cell = { x, w: CHART.col }
    return [
      center(d.count || '', base - h - 28, 28, 20, COLOR.dim, cell),
      rect(x + 8, base - h, 29, h, d.count >= s.cfg.goal ? COLOR.rest : d.count ? COLOR.accent : COLOR.track, d.count ? 8 : 1),
      center(DAYS[weekday(d.day)], base + 4, 30, 20, d.day === today ? COLOR.main : COLOR.dim, cell),
      { type: 'tap', src: 'tap_col', x, y: CHART.y, w: CHART.col, h: CHART.h, action: { open: 'page/day', params: d.day } },
    ]
  })
  return [
    title('7 ngày'),
    ...chart,
    ...row('30 ngày', `${all.count} phiên`, 262),
    ...row('Tập trung', minutesText(all.minutes), 296),
    ...row('Chuỗi ngày', `${currentStreak(s.streak, today)} ngày`, 330),
    ...row('Dài nhất', `${s.streak.best} ngày`, 364),
  ]
}

export function buildDay(s, day, now) {
  const today = dayKey(now)
  const stats = dayStats(s.days, day)
  const { goal } = s.cfg
  const blocks = stats.sessions.filter(([end]) => end !== null).map(([end, minutes]) => {
    const x = Math.round((W * Math.max(0, end - minutes)) / 1440)
    return rect(X + x, 132, Math.max(3, Math.round((W * end) / 1440) - x), 24, COLOR.accent, 4)
  })
  return [
    glow,
    title(day === today ? 'Hôm nay' : dateText(day)),
    center(`${stats.count} phiên · ${minutesText(stats.minutes)}`, 58, 34, 23, COLOR.main),
    center(`${percent(stats.count, goal)} mục tiêu`, 94, 28, 20, stats.count >= goal ? COLOR.rest : COLOR.dim),
    rect(X, 132, W, 24, COLOR.track, 8),
    ...blocks,
    ...['0h', '6h', '12h', '18h', '24h'].map((label, i) =>
      text(label, 158, 24, 17, COLOR.dim, { x: X + Math.round((i * W) / 4) - [0, 26, 26, 26, 52][i], w: 52, align: i === 0 ? 'left' : i === 4 ? 'right' : 'center' })),
    ...split(stats, 188),
    ...(day > shiftDay(today, 1 - HISTORY_DAYS) ? [button('Trước', X, 372, 152, 60, { day: shiftDay(day, -1) })] : []),
    ...(day < today ? [button('Sau', X + 166, 372, 152, 60, { day: shiftDay(day, 1) })] : []),
  ]
}

// ---- Settings ----

const lengths = (cfg) => `${cfg.work}/${cfg.break}/${cfg.long}`
const autoText = ({ autoBreak, autoWork }) =>
  (autoBreak && autoWork ? 'nghỉ, làm' : autoBreak ? 'nghỉ' : autoWork ? 'làm' : 'tắt')
const areaCount = (areas) => AREAS.filter((_, i) => areas & (1 << i)).length
const moveSetting = ({ move, areas }) => (move ? `${areaCount(areas)} vùng` : 'tắt')

function menuOps({ cfg }) {
  const items = [
    ['Thời lượng', lengths(cfg), 'time', 'timer'],
    ['Mục tiêu', `${cfg.goal} phiên`, 'goal', 'target'],
    ['Tự chạy', autoText(cfg), 'auto', 'repeat'],
    ['Rung', VIBRATIONS[cfg.vibrate].toLowerCase(), 'vibrate', 'vibrate'],
    ['Bài tập', moveSetting(cfg), 'move', 'move'],
    ['20-20-20', cfg.eye ? 'bật' : 'tắt', 'eye', 'eye'],
  ]
  return [
    title('Cài đặt'),
    ...items.flatMap(([label, value, params, icon], i) => {
      const x = 36 + (i % 2) * 163
      const y = 68 + Math.floor(i / 2) * 114
      const inside = { x: x + 6, w: 143 }
      return [
        rect(x, y, 155, 106, COLOR.row, 22),
        image(`ic_${icon}`, x + 57, y + 9, 40, 40),
        center(label, y + 50, 28, 21, COLOR.main, { ...inside, bold: true }),
        center(value, y + 77, 24, 18, COLOR.dim, inside),
        { type: 'tap', src: 'tap_tile_s', x, y, w: 155, h: 106, action: { open: 'page/settings', params } },
      ]
    }),
  ]
}

function stepper(cfg, key, label, value, y) {
  const { min, max } = LIMITS[key]
  const side = (name, x, by, active) =>
    (active ? [button(name, x, y, 68, 66, { step: { key, by } })] : [])
  return [
    ...side('-', 30, -1, cfg[key] > min),
    center(label, y + 2, 28, 20, COLOR.dim, { x: 102, w: 186 }),
    center(value, y + 28, 36, 25, COLOR.main, { x: 102, w: 186, bold: true }),
    ...side('+', 292, 1, cfg[key] < max),
  ]
}

const choice = (name, y, h, action, on) => button(name, 40, y, 310, h, action, on)
const note = (value, y, h) => center(value, y, h, 20, COLOR.dim, { wrap: true })

function presetOps({ cfg }) {
  const same = (p) => p.work === cfg.work && p.break === cfg.break && p.long === cfg.long
  return [
    title('Thời lượng'),
    center('làm / nghỉ / nghỉ dài', 56, 28, 20, COLOR.dim),
    ...PRESETS.map((p, i) => choice(`${lengths(p)} phút`, 94 + i * 78, 68, { set: p }, same(p))),
    center(PRESETS.some(same) ? 'vuốt lên để tự chỉnh' : `đang dùng ${lengths(cfg)}, vuốt lên`, 336, 32, 20, COLOR.accent),
    center('Áp dụng từ pha sau', 372, 28, 20, COLOR.dim),
  ]
}

const customOps = ({ cfg }) => [
  title('Tự chỉnh'),
  ...stepper(cfg, 'work', 'Làm việc', `${cfg.work} phút`, 64),
  ...stepper(cfg, 'break', 'Giải lao', `${cfg.break} phút`, 144),
  ...stepper(cfg, 'long', 'Nghỉ dài', `${cfg.long} phút`, 224),
  ...stepper(cfg, 'every', 'Nghỉ dài sau', `${cfg.every} phiên`, 304),
  center('Áp dụng từ pha sau', 384, 28, 20, COLOR.dim),
]

// kind: time | goal | auto | vibrate | move | eye. Only 'time' has two screens.
export function buildSettings(kind, s) {
  const { cfg } = s
  const toggle = (name, key, y, h = 74) => choice(`${name}: ${cfg[key] ? 'bật' : 'tắt'}`, y, h, { set: { [key]: !cfg[key] } }, cfg[key])
  if (kind === 'move') {
    return [
      glow,
      title('Bài tập khi nghỉ'),
      toggle('Bài tập', 'move', 64, 64),
      ...(cfg.move ? AREAS.map((name, i) =>
        button(name, i % 2 ? 199 : 36, 142 + Math.floor(i / 2) * 70, 155, 62, { area: i }, cfg.areas & (1 << i)))
        : [note('Mỗi lần nghỉ có một bài 2 phút, lần lượt từng vùng bạn chọn.', 170, 90)]),
      center(cfg.move ? 'chọn ít nhất 1 vùng' : 'Bật để chọn vùng', 356, 30, 19, COLOR.dim),
    ]
  }
  if (kind === 'eye') {
    return [
      glow,
      title('Mắt 20-20-20'),
      toggle('Nhắc nhìn xa', 'eye', 72),
      note('Khi đang làm việc, cứ 20 phút đồng hồ rung nhẹ: nhìn xa 6 m trong 20 giây. Báo cả khi app đóng.', 166, 140),
      button('Thử thông báo', 75, 330, 240, 66, { test: 'eye' }),
    ]
  }
  if (kind === 'time') return stack([presetOps(s), customOps(s)])
  if (kind === 'goal') {
    return [
      glow,
      title('Mục tiêu mỗi ngày'),
      ...stepper(cfg, 'goal', 'Số phiên', `${cfg.goal} phiên`, 150),
      center(`khoảng ${minutesText(cfg.goal * cfg.work)} tập trung`, 240, 32, 20, COLOR.dim),
    ]
  }
  if (kind === 'auto') {
    return [
      glow,
      title('Tự chạy'),
      toggle('Tự bắt đầu nghỉ', 'autoBreak', 72),
      toggle('Tự làm tiếp', 'autoWork', 158),
      note(`Khi app đóng, tự chạy và báo tối đa ${CHAIN + 1} pha rồi dừng chờ bạn. Mở app là tính lại từ đầu.`, 250, 116),
    ]
  }
  return [
    glow,
    title('Kiểu rung'),
    ...VIBRATIONS.map((name, i) =>
      button(name, i % 2 ? 199 : 36, 66 + Math.floor(i / 2) * 76, 155, 68, { set: { vibrate: i } }, cfg.vibrate === i)),
    center('Kiểu rung tuỳ motor của đồng hồ', 300, 30, 19, COLOR.dim),
    button('Thử thông báo', 75, 348, 240, 66, { test: true }),
  ]
}

// ---- Exercise ----

// session: see exercise.js
export function buildExercise(session, now, s) {
  const routine = ROUTINES[session.id]
  const { steps } = routine
  const head = [glow, title(`${routine.name} · ${Math.round(walk.routineSeconds(session.id) / 60)} phút`)]
  if (walk.isDone(session)) {
    const { today, week } = moveCounts(s, now)
    return [
      ...head,
      ...ring(1, 'ring_move', MOVE_RING, 22),
      center('Xong', 150, 60, 44, COLOR.main, { bold: true }),
      center(`${today} hôm nay`, 212, 30, 20, COLOR.dim, { x: 120, w: 150 }),
      center(`${week} bài tập tuần này`, 304, 32, 21, COLOR.rest, { bold: true }),
      button('Đóng', 95, 368, 200, 62, { close: true }, true),
    ]
  }
  const left = walk.secondsLeft(session, now)
  return [
    ...head,
    center(`bước ${session.step + 1}/${steps.length}`, 56, 30, 20, COLOR.dim),
    ...ring(walk.stepProgress(session, now), 'ring_move', MOVE_RING, 22),
    ...digits(`${left}`, 140, 64, COLOR.main),
    center('giây', 222, 28, 20, COLOR.dim, { x: 120, w: 150 }),
    center(steps[session.step][0], 294, 70, 21, COLOR.main, { wrap: true }),
    button('Bỏ qua', X, 368, 152, 62, { close: true }),
    button('Tiếp', X + 166, 368, 152, 62, { next: true }, true),
  ]
}

export const buildLabels = (s) => [
  glow,
  title('Nhãn phiên này'),
  ...LABELS.map((name, i) => choice(name, 66 + i * 70, 62, { label: i }, s.label === i)),
]

// ---- Page of snapping screens ----

// Puts screens under each other, with page dots on the right edge.
function stack(screens) {
  const top = 225 - screens.length * 9 + 5
  return screens.flatMap((ops, i) => [
    glow,
    ...ops,
    ...screens.map((_, n) => rect(376, top + n * 18, 8, 8, n === i ? COLOR.accent : COLOR.track, 4)),
  ].map((op) => ({ ...op, y: op.y + i * SCREEN_H })))
}

export const buildMain = (s, now) => stack([buildTimer(s, now), todayOps(s, now), weekOps(s, now), menuOps(s)])
