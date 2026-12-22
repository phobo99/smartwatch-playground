// Watch side: pure functions that turn data into draw operations.
import { OPTIONS } from './settings.js'

export const CACHE_KEY = 'lastResult'
export const COLOR = {
  main: 0xffffff, dim: 0x9a9aa2, accent: 0xf08f68, week: 0xa995ff, waiting: 0xffc145, running: 0x4be0b0,
  row: 0x17171b, red: 0xff5a5f, track: 0x2a2a30, press: 0x4a4a52,
}
export const SCREEN_H = 450

const MINUTE = 60000
const HOUR = 60 * MINUTE
const STATE_TEXT = { waiting: 'chờ bạn', running: 'đang chạy', done: 'xong' }
const STATE_COLOR = { waiting: COLOR.waiting, running: COLOR.running, done: COLOR.dim }

const ERRORS = {
  no_config: ['Chưa cấu hình', 'Trên điện thoại: app Zepp, cài đặt của Claude Monitor, nhập URL và token.'],
  unauthorized: ['Sai token', 'Tới được Mac nhưng token không khớp. Token đúng nằm trong ~/.claude-monitor/token.'],
  unreachable: ['Không tới được Mac', 'Kiểm tra: server đang chạy, đúng URL, cùng Wi-Fi. Điện thoại có thể chặn http.'],
  timeout: ['Mac không trả lời', 'Mac đang ngủ, sai IP, khác Wi-Fi, hoặc tường lửa chặn.'],
  bad_response: ['Phản hồi lạ', 'Có trả lời nhưng không phải của server này. Kiểm tra URL và cổng.'],
  gateway: ['Server đã tắt', 'Tailscale trả lời nhưng server thì không. Chạy lại node mac/server.mjs.'],
  no_phone: ['Mất kết nối điện thoại', 'Kiểm tra Bluetooth và mở app Zepp trên điện thoại.'],
}

export function errorText({ error, detail = '' }) {
  let kind = error
  if (error === 'unreachable' && detail === 'timeout') kind = 'timeout'
  if (error === 'bad_response' && detail === 'HTTP 502') kind = 'gateway'
  const [title, hint] = ERRORS[kind] || ERRORS.bad_response
  return { title, hint, detail }
}

export function parseCache(text) {
  try {
    const cache = JSON.parse(text)
    return cache && Array.isArray(cache.sessions) ? cache : null
  } catch (e) {
    return null
  }
}

export function ageText(seconds) {
  if (seconds < 60) return 'dưới 1 phút'
  if (seconds < 3600) return `${Math.floor(seconds / 60)} phút`
  return `${Math.floor(seconds / 3600)} giờ`
}

const pad = (n) => (n < 10 ? `0${n}` : `${n}`)
export const clock = (ms) => `${pad(new Date(ms).getHours())}:${pad(new Date(ms).getMinutes())}`

const DAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
const dayClock = (ms) => `${DAYS[new Date(ms).getDay()]} ${clock(ms)}`
const whenText = (ms, now) => (ms - now < 24 * HOUR ? clock(ms) : dayClock(ms))

export function durationText(ms) {
  const minutes = Math.max(0, Math.floor(ms / MINUTE))
  if (minutes < 60) return `${minutes} phút`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} giờ ${minutes % 60} phút`
  return `${Math.floor(hours / 24)} ngày ${hours % 24} giờ`
}

const shortDuration = (minutes) => (minutes < 60 ? `${minutes} phút` : `${Math.floor(minutes / 60)}g${pad(minutes % 60)}`)
const money = (value) => `~$${value.toFixed(value < 100 ? 2 : 0)}`
const compact = (n) => (n < 1000 ? `${n}` : `${(n / 1000).toFixed(n < 10000 ? 1 : 0)}k`)
const linesText = ({ added, removed }) => `+${compact(added || 0)} -${compact(removed || 0)}`
const cut = (value, max) => (value.length > max ? `${value.slice(0, max - 1)}…` : value)
const has = (value) => value !== undefined && value !== null

export const toRows = (sessions) => sessions.map((s) => ({
  project: cut(s.project, 19),
  status: `${STATE_TEXT[s.state]} · ${ageText(s.age)}`,
}))

// Sessions arrive sorted by state, so each state is one [start, end] range.
export function stateRanges(sessions, typeIds) {
  const ranges = []
  sessions.forEach((s, i) => {
    const last = ranges[ranges.length - 1]
    if (last && last.type_id === typeIds[s.state]) last.end = i
    else ranges.push({ start: i, end: i, type_id: typeIds[s.state] })
  })
  return ranges
}

const levelColor = (percent) =>
  percent >= 90 ? COLOR.red : percent >= 70 ? COLOR.waiting : COLOR.accent

// Draw operations: { type: text | rect | arc | image | tap | button, ...position, action? }
const X = 36
const W = 318
const text = (value, y, h, size, color, extra) =>
  ({ type: 'text', x: X, y, w: W, h, text: value, size, color, align: 'left', ...extra })
const centered = (value, y, h, size, color, extra) => text(value, y, h, size, color, { align: 'center', ...extra })
const paragraph = (value, y, h, size, color) => text(value, y, h, size, color, { align: 'center', wrap: true })
const heading = (value) => centered(value, 24, 38, 25, COLOR.main, { bold: true })
const GLOW = { type: 'image', x: 0, y: 0, src: 'glow.png' }
const rect = (x, y, w, h, color, radius = 0) => ({ type: 'rect', x, y, w, h, color, radius })
const button = (label, x, w, action) => ({ type: 'button', x, y: 364, w, h: 60, text: label, action })
const pair = (label, value, y, labelW, color = COLOR.main) => [
  text(label, y, 32, 21, COLOR.dim, { w: labelW }),
  text(value, y, 32, 20, color, { bold: true, x: X + labelW, w: W - labelW, align: 'right' }),
]

function bar(y, percent, color) {
  const width = Math.round((W * Math.min(100, Math.max(0, percent))) / 100)
  return [rect(X, y, W, 14, COLOR.track, 7), rect(X, y, Math.max(14, width), 14, color, 7)]
}

// Two gradient rings: 5 hours outside, 7 days inside. A dark arc hides the unused part.
const RINGS = {
  five_hour: { label: '5 giờ', src: 'ring_five', x: 77, w: 236, color: COLOR.accent },
  seven_day: { label: '7 ngày', src: 'ring_week', x: 103, w: 184, color: COLOR.week },
}

function usageRing(key, usage, y, now) {
  const { src, x, w, label, color } = RINGS[key]
  // The window may have reset since the numbers were saved.
  const window = usage[key]
  const live = window && window.resetsAt > now
  const percent = live ? Math.round(window.percent) : 0
  const from = Math.min(269, Math.round(3.6 * Math.max(0, percent)) - 90)
  const outer = key === 'five_hour'
  const line = y + (outer ? 246 : 280)
  return [
    { type: 'image', x, y: y + x - 77, src: `${src}${percent >= 90 ? '_red' : ''}.png` },
    { type: 'arc', x, y: y + x - 77, w, h: w, line: 20, from, to: 270, color: percent >= 100 ? COLOR.red : COLOR.track },
    outer
      ? centered(live ? `${percent}%` : '--', y + 72, 62, 48, percent >= 90 ? COLOR.red : COLOR.main, { x: 125, w: 140, bold: true })
      : centered(`${label} ${live ? `${percent}%` : '--'}`, y + 132, 30, 20, percent >= 90 ? COLOR.red : COLOR.week, { x: 125, w: 140 }),
    rect(X, line + 10, 12, 12, color, 6),
    text(label, line, 32, 20, COLOR.main, { x: X + 20, w: 70, bold: true }),
    text(live ? `${whenText(window.resetsAt, now)} · ${durationText(window.resetsAt - now)} nữa` : 'chưa có số mới',
      line, 32, 17, COLOR.dim, { x: X + 88, w: W - 88, align: 'right' }),
  ]
}

function usageOps(usage, y, now) {
  if (!usage) {
    return [
      centered('Chưa có usage', y + 90, 40, 27, COLOR.main, { bold: true }),
      paragraph('Cần status line của Claude Code và gói Pro, Max hoặc Ultra.', y + 140, 90, 20, COLOR.dim),
    ]
  }
  return [...usageRing('five_hour', usage, y, now), ...usageRing('seven_day', usage, y, now)]
}

// How many sessions are in each state, as three pills.
function countPills(sessions, y) {
  return [['waiting', 'chờ'], ['running', 'chạy'], ['done', 'xong']].flatMap(([state, label], i) => {
    const n = sessions.filter((s) => s.state === state).length
    const x = X + i * 109
    return [
      rect(x, y, 100, 42, COLOR.row, 21),
      centered(`${n} ${label}`, y + 4, 34, 20, n ? STATE_COLOR[state] : COLOR.dim, { x, w: 100, bold: true }),
    ]
  })
}

function usageScreen({ cache, now, problem }) {
  if (!cache) {
    return [
      centered(problem ? problem.title : 'Đang tải…', 130, 44, 27, problem ? COLOR.waiting : COLOR.main, { bold: true }),
      paragraph(problem ? problem.hint : '', 180, 130, 21, COLOR.dim),
      centered('vuốt lên', 392, 28, 18, COLOR.dim),
    ]
  }
  return [
    ...usageOps(cache.usage, 18, now),
    ...countPills(cache.sessions, 340),
    centered(problem ? `${problem.title} · số cũ ${clock(cache.at)}` : `cập nhật ${clock(cache.at)}`,
      390, 30, 18, problem ? COLOR.waiting : COLOR.dim, { x: 60, w: 270 }),
  ]
}

const ROWS = 3
const NOT_LOADED = 'Chưa tải được từ Mac. Xem màn Kết nối.'

function rowOps(s, y) {
  const [row] = toRows([s])
  return [
    rect(X - 11, y, 340, 84, COLOR.row, 20),
    rect(X + 3, y + 18, 6, 48, STATE_COLOR[s.state], 3),
    text(row.project, y + 8, 40, 25, COLOR.main, { x: X + 20, w: 290, bold: true }),
    text(row.status, y + 46, 30, 20, STATE_COLOR[s.state], { x: X + 20, w: 290 }),
    { type: 'tap', x: X - 11, y, w: 340, h: 84, action: { open: s.id } },
  ]
}

function sessionsScreen({ cache }) {
  const sessions = cache ? cache.sessions : []
  const ops = [heading('Phiên')]
  if (sessions.length) sessions.slice(0, ROWS).forEach((s, i) => ops.push(...rowOps(s, 70 + i * 94)))
  else ops.push(centered('Chưa có phiên nào', 180, 44, 26, COLOR.main))
  if (sessions.length > ROWS) ops.push(button(`Tất cả ${sessions.length}`, 85, 220, { page: 'page/sessions' }))
  return ops
}

// buckets: must match WINDOWS in mac/usage.mjs.
const CHARTS = {
  five_hour: { label: '5 giờ', span: 5 * HOUR, buckets: 30, axis: clock },
  seven_day: { label: '7 ngày', span: 168 * HOUR, buckets: 28, axis: dayClock },
}
const PLOT = { y: 128, w: 280, h: 140 }

export function paceText(window, pace, now) {
  if (window.percent >= 100) return `Đã chạm 100%. Có lại lúc ${whenText(window.resetsAt, now)}.`
  if (!has(pace)) return 'Chưa đủ dữ liệu để ước tính.'
  if (!pace) return 'Ước tính: theo tốc độ này đủ tới lúc reset.'
  return `Ước tính: theo tốc độ này chạm 100% lúc ${whenText(pace, now)}.`
}

function chartScreen(key, { cache, now }) {
  const { label, span, buckets, axis } = CHARTS[key]
  const window = cache && cache.usage && cache.usage[key]
  const ops = [heading(`Biểu đồ ${label}`)]
  if (!window || window.resetsAt <= now) {
    return [...ops, centered('Chưa có số mới', 180, 44, 26, COLOR.main),
      paragraph(cache ? 'Có lại sau câu trả lời tiếp theo của Claude Code trên Mac.' : NOT_LOADED, 230, 90, 21, COLOR.dim)]
  }
  const { v = [], pace } = (cache.chart && cache.chart[key]) || {}
  const percent = Math.round(window.percent)
  const start = window.resetsAt - span
  const bottom = PLOT.y + PLOT.h
  ops.push(
    text(`${percent}%`, 64, 54, 42, levelColor(percent), { w: 120, bold: true }),
    text(`còn ${durationText(window.resetsAt - now)}`, 80, 32, 20, COLOR.dim, { x: X + 120, w: W - 120, align: 'right' }),
  )
  for (const mark of [100, 50, 0]) {
    const y = bottom - (PLOT.h * mark) / 100
    ops.push(rect(X, y, PLOT.w, 2, COLOR.track), text(`${mark}`, y - 11, 24, 16, COLOR.dim, { x: X + PLOT.w + 4, w: 34, align: 'right' }))
  }
  // Always one rectangle per bucket, so a refresh updates them in place.
  for (let i = 0; i < buckets; i++) {
    const x = X + Math.round((i * PLOT.w) / buckets)
    const w = X + Math.round(((i + 1) * PLOT.w) / buckets) - x - 2
    if (i < v.length) {
      const h = v[i] < 0 ? 2 : Math.max(4, Math.round((PLOT.h * Math.min(100, v[i])) / 100))
      ops.push(rect(x, bottom - h, w, h, v[i] < 0 ? COLOR.track : levelColor(v[i]), h > 6 ? 3 : 0))
      continue
    }
    // The estimate continues as dots until it reaches 100%.
    const t = start + ((i + 0.5) * span) / buckets
    const guess = pace ? window.percent + ((100 - window.percent) * (t - now)) / (pace - now) : 101
    ops.push(guess <= 100 && t > now
      ? rect(x, Math.round(bottom - (PLOT.h * guess) / 100), w, 4, COLOR.waiting)
      : rect(x, bottom - 2, w, 2, COLOR.track))
  }
  return [...ops,
    text(axis(start), bottom + 6, 26, 18, COLOR.dim, { w: 140 }),
    text(axis(window.resetsAt), bottom + 6, 26, 18, COLOR.dim, { x: X + PLOT.w - 140, w: 140, align: 'right' }),
    paragraph(paceText(window, pace, now), 312, 62, 20, pace ? COLOR.waiting : COLOR.main),
    centered(`số lúc ${clock(cache.usage.at)}`, 384, 28, 18, COLOR.dim),
  ]
}

// Totals saved yesterday must not pass for today's.
function dayTitle(cache, now) {
  const at = new Date(cache ? cache.at : now)
  return at.toDateString() === new Date(now).toDateString() ? 'Hôm nay' : `Ngày ${at.getDate()}/${at.getMonth() + 1}`
}

const noToday = (title, cache) => [heading(title), centered('Chưa có số liệu', 180, 44, 26, COLOR.main),
  paragraph(cache ? 'Cần server bản 2.0 trên Mac.' : NOT_LOADED, 230, 60, 21, COLOR.dim)]

function todayScreen({ cache, now }) {
  const title = dayTitle(cache, now)
  const today = cache && cache.today
  if (!today) return noToday(title, cache)
  const tiles = [
    ['Lượt hỏi', today.turns], ['Phiên', today.sessions],
    ['Claude chạy', shortDuration(today.minutes)], ['Chi phí', money(today.cost)],
    ['Dòng sửa', linesText(today)], ['Dự án', today.projectCount],
  ]
  return [heading(title),
    ...tiles.flatMap(([label, value], i) => {
      const x = 33 + (i % 2) * 166
      const y = 68 + Math.floor(i / 2) * 100
      return [
        rect(x, y, 158, 92, COLOR.row, 22),
        text(`${value}`, y + 10, 44, 27, COLOR.main, { x: x + 6, w: 146, align: 'center', bold: true }),
        text(label, y + 53, 30, 19, COLOR.accent, { x: x + 6, w: 146, align: 'center' }),
      ]
    }),
    paragraph('Chi phí: ước tính theo giá API', 376, 30, 18, COLOR.dim),
  ]
}

function projectsScreen({ cache, now }) {
  const title = `Dự án · ${dayTitle(cache, now).toLowerCase()}`
  const today = cache && cache.today
  if (!today) return noToday(title, cache)
  if (!today.projects.length) return [heading(title), centered('Chưa có gì', 180, 44, 26, COLOR.main)]
  const more = today.projectCount - today.projects.length
  return [heading(title),
    ...today.projects.flatMap((p, i) => {
      const y = 68 + i * 63
      return [
        text(cut(p.name, 17), y, 32, 21, COLOR.main, { w: 218, bold: true }),
        text(money(p.cost), y, 32, 21, COLOR.accent, { bold: true, x: X + 218, w: W - 218, align: 'right' }),
        text(`${p.turns} lượt · ${shortDuration(p.minutes)} · ${linesText(p)}`, y + 31, 26, 19, COLOR.dim),
      ]
    }),
    ...(more > 0 ? [centered(`và ${more} dự án khác`, 386, 28, 18, COLOR.dim)] : []),
  ]
}

function connectionScreen({ cache, now, problem, busy, errors, ms, total, settings }) {
  const age = cache && Math.max(0, Math.round((now - cache.at) / 1000))
  const usageAt = cache && cache.usage && cache.usage.at
  const diag = cache && cache.diag
  // Which phone code answered and which fields the Mac sent; no line means old phone code.
  const got = diag
    ? `ĐT ${diag.phone} nhận: ${(diag.keys || 'trống').split(',').join(', ')}. ĐH nhận: ${(diag.watch || '?').split(',').filter((k) => k !== 'ok' && k !== 'ms' && k !== 'diag').join(', ')}`
    : ''
  const hint = problem
    ? `${problem.title}. ${problem.hint}`
    : got || `Hỏi lại mỗi ${settings.poll} giây. Chỉ cập nhật và rung khi app đang mở.`
  return [heading('Kết nối'),
    ...pair('Trạng thái', busy ? 'đang hỏi…' : problem ? `lỗi${problem.detail ? ` (${cut(problem.detail, 14)})` : ''}` : 'tốt', 66, 118,
      problem ? COLOR.waiting : COLOR.main),
    ...pair('Lần cuối tốt', cache ? `${clock(cache.at)} · ${ageText(age)}` : 'chưa có', 100, 128),
    ...pair('Lỗi liên tiếp', `${errors || 0}`, 134, 160, errors ? COLOR.waiting : COLOR.main),
    ...pair('Mac / tổng', total ? `${ms || 0} / ${total} ms` : '--', 168, 134),
    ...pair('Số usage lúc', usageAt ? whenText(usageAt, now) : '--', 202, 160),
    paragraph(hint, 242, 116, 20, problem ? COLOR.waiting : COLOR.dim),
    button('Làm mới', 40, 150, { refresh: true }),
    button('Cài đặt', 200, 150, { page: 'page/settings' }),
  ]
}

const BUILDERS = {
  usage: usageScreen,
  sessions: sessionsScreen,
  five_hour: (state) => chartScreen('five_hour', state),
  seven_day: (state) => chartScreen('seven_day', state),
  today: todayScreen,
  projects: projectsScreen,
  connection: connectionScreen,
}

// Usage and connection always stay: the settings button is on the last one.
export const screenNames = (settings) => [
  'usage',
  ...(settings.sessions ? ['sessions'] : []),
  ...(settings.charts ? ['five_hour', 'seven_day'] : []),
  ...(settings.today ? ['today'] : []),
  ...(settings.projects ? ['projects'] : []),
  'connection',
]

// Stacks screens vertically and adds page dots on the right edge.
function stack(screens) {
  const top = 225 - (screens.length * 18 - 10) / 2
  return screens.flatMap((ops, i) => [
    GLOW,
    ...ops,
    ...screens.map((_, n) => rect(374, top + n * 18, 8, 8, n === i ? COLOR.accent : COLOR.track, 4)),
  ].map((op) => ({ ...op, y: op.y + i * SCREEN_H })))
}

// state: { cache: { at, usage, chart, today, sessions } | null, error: result | null,
//          errors, busy, ms, total, settings }
export function buildScreens(state, now) {
  const input = { ...state, now, problem: state.error && errorText(state.error) }
  return stack(screenNames(state.settings).map((name) => BUILDERS[name](input)))
}

const TIMELINE = {
  w: ['chờ bạn', COLOR.waiting], r: ['đang chạy', COLOR.running], d: ['xong', COLOR.dim], e: ['đã đóng', COLOR.dim],
}

export function buildDetail(session, now, at) {
  if (!session) return [centered('Phiên đã đóng', 190, 44, 26, COLOR.main)]
  const info = session.info || {}
  const passed = Math.max(0, now - at)
  const line = (label, value, y) => pair(label, value, y, 124)
  // The saved total stops at `at`; a session still waiting keeps counting.
  const waited = (session.waited || 0) + (session.state === 'waiting' ? passed : 0)
  const main = [
    text(cut(session.project, 17), 36, 42, 26, COLOR.main, { bold: true, x: 60, w: 270, align: 'center' }),
    centered(`${STATE_TEXT[session.state]} · ${ageText(session.age + Math.round(passed / 1000))}`, 78, 34, 22, STATE_COLOR[session.state]),
    ...line('Context', has(info.context) ? `${Math.round(info.context)}%` : '--', 122),
    ...bar(158, info.context || 0, levelColor(info.context || 0)),
    ...line('Model', info.model || '--', 184),
    ...line('Thời gian', has(info.duration) ? durationText(info.duration) : '--', 220),
    ...line('Đã chờ bạn', has(session.waited) ? durationText(waited) : '--', 256),
    ...line('Sửa code', has(info.added) ? `+${info.added} / -${info.removed || 0}` : '--', 292),
    ...line('Chi phí', has(info.cost) ? `~$${info.cost.toFixed(2)}` : '--', 328),
    centered('Chi phí: ước tính theo giá API', 376, 28, 18, COLOR.dim),
  ]

  const steps = session.tl || []
  const history = [heading('Diễn biến')]
  if (!steps.length) history.push(centered('Chưa có mốc nào', 180, 44, 26, COLOR.main))
  // Newest first.
  steps.map(([state, from], i) => ({ state, from, to: i + 1 < steps.length ? steps[i + 1][1] : now }))
    .reverse()
    .forEach(({ state, from, to }, i) => {
      const [name, color] = TIMELINE[state] || TIMELINE.e
      const y = 70 + i * 40
      history.push(
        text(clock(from), y, 34, 22, COLOR.dim, { w: 74 }),
        text(name, y, 34, 22, color, { x: X + 74, w: 124 }),
        text(durationText(to - from), y, 34, 20, COLOR.dim, { x: X + 198, w: W - 198, align: 'right' }),
      )
    })
  return stack([main, history])
}

// One tall page that scrolls freely.
export function buildSettings(settings) {
  return [
    GLOW,
    heading('Cài đặt'),
    paragraph('Bấm để đổi. Chỉ rung khi app đang mở, mỗi mức usage một lần cho tới khi reset.', 66, 84, 19, COLOR.dim),
    ...OPTIONS.flatMap(({ key, label, text: format }, i) => {
      const y = 160 + i * 94
      const value = settings[key]
      return [
        rect(X - 11, y, 340, 84, COLOR.row, 20),
        text(label, y + 9, 36, 22, COLOR.main, { x: X + 8, w: 300, bold: true }),
        text(format(value), y + 45, 30, 20, value ? COLOR.accent : COLOR.dim, { x: X + 8, w: 300 }),
        { type: 'tap', x: X - 11, y, w: 340, h: 84, action: { change: key } },
      ]
    }),
    centered('Vuốt phải để quay lại', 160 + OPTIONS.length * 94 + 6, 60, 19, COLOR.dim),
  ]
}

// Swipe widget: it cannot fetch, so it always says how old its numbers are.
// A tap anywhere opens the app.
export function buildWidget(cache, now) {
  const open = { type: 'tap', src: 'tap_full', x: 0, y: 0, w: 390, h: 450, action: { app: true } }
  if (!cache) {
    return [GLOW, centered('Claude Monitor', 150, 44, 28, COLOR.main, { bold: true }), centered('Chạm để tải lần đầu', 200, 36, 21, COLOR.dim), open]
  }
  const passed = Math.max(0, Math.round((now - cache.at) / 1000))
  const waiting = cache.sessions.filter((s) => s.state === 'waiting').sort((a, b) => b.age - a.age)[0]
  return [
    GLOW,
    ...usageOps(cache.usage, 18, now),
    ...countPills(cache.sessions, 340),
    centered(waiting && passed < 1800 ? `${cut(waiting.project, 13)} chờ ${ageText(waiting.age + passed).replace('dưới 1', '<1')}` : `số ${ageText(passed)} trước`,
      390, 30, 18, waiting || passed > 1800 ? COLOR.waiting : COLOR.dim, { x: 60, w: 270 }),
    open,
  ]
}
