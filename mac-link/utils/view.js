// Watch side: pure functions that turn data into draw operations for draw.js:
// { type: text | rect | image | tap | button, ...position, action? }. Design size 390x450, corners 86.
import { OPTIONS } from './settings.js'
import { durationText, PRESETS } from './shared.js'

export const CACHE_KEY = 'v1.cache'
export const COLOR = {
  main: 0xffffff, dim: 0x9a9aa2, accent: 0x818cf8, soft: 0xb4bccf, ok: 0x4be0b0, warn: 0xffc145,
  row: 0x17171b, red: 0xff5a5f, track: 0x2a2a30, press: 0x4a4a52,
}
export const SCREEN_H = 450

const MINUTE = 60000

const ERRORS = {
  no_config: ['Chưa cấu hình', 'Trên điện thoại: app Zepp, cài đặt của Mac Link, nhập URL và token.'],
  unauthorized: ['Sai token', 'Tới được Mac nhưng token không khớp. Token đúng nằm trong ~/.mac-link/token.'],
  unreachable: ['Không tới được Mac', 'Kiểm tra: server đang chạy, đúng URL, cùng Wi-Fi. Điện thoại có thể chặn http.'],
  timeout: ['Mac không trả lời', 'Mac đang ngủ, sai IP, khác Wi-Fi, hoặc tường lửa chặn.'],
  bad_response: ['Phản hồi lạ', 'Có trả lời nhưng không phải của server này. Kiểm tra URL và cổng.'],
  gateway: ['Server đã tắt', 'Tailscale trả lời nhưng server thì không. Chạy lại node mac/server.mjs.'],
  no_phone: ['Mất kết nối điện thoại', 'Kiểm tra Bluetooth và mở app Zepp trên điện thoại.'],
  bad_request: ['Yêu cầu sai', 'Đồng hồ gửi lệnh không có trong danh sách cho phép.'],
}

export function errorText({ error, detail = '' }) {
  let kind = error
  if (error === 'unreachable' && detail === 'timeout') kind = 'timeout'
  if (error === 'bad_response' && detail === 'HTTP 502') kind = 'gateway'
  const [title, hint] = ERRORS[kind] || ERRORS.bad_response
  return { title, hint, detail }
}

// Saved data must survive later versions: anything odd counts as nothing saved.
export function parseCache(text) {
  try {
    const c = JSON.parse(text)
    return c && Array.isArray(c.jobs) && Array.isArray(c.lists) && c.calendar && Array.isArray(c.calendar.events) ? c : null
  } catch (e) {
    return null
  }
}

const pad = (n) => (n < 10 ? `0${n}` : `${n}`)
export const clock = (ms) => `${pad(new Date(ms).getHours())}:${pad(new Date(ms).getMinutes())}`
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString()
const whenText = (ms, now) => (sameDay(ms, now) ? clock(ms) : `${new Date(ms).getDate()}/${new Date(ms).getMonth() + 1} ${clock(ms)}`)
const cut = (value, max) => (value.length > max ? `${value.slice(0, max - 1)}…` : value)

export function ageText(seconds) {
  if (seconds < 60) return 'dưới 1 phút'
  if (seconds < 3600) return `${Math.floor(seconds / 60)} phút`
  return `${Math.floor(seconds / 3600)} giờ`
}

// "đi-chợ" -> "Đi chợ"
export const listTitle = (name) => {
  const words = String(name).replace(/[-_]+/g, ' ').trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

// ---- Draw operation helpers ----

const X = 36
const W = 318
const text = (value, y, h, size, color, extra) =>
  ({ type: 'text', x: X, y, w: W, h, text: `${value}`, size, color, align: 'left', ...extra })
const centered = (value, y, h, size, color, extra) => text(value, y, h, size, color, { align: 'center', ...extra })
const paragraph = (value, y, h, size, color, extra) => text(value, y, h, size, color, { align: 'center', wrap: true, ...extra })
const heading = (value) => centered(value, 24, 38, 25, COLOR.main, { bold: true })
const GLOW = { type: 'image', x: 0, y: 0, src: 'glow.png' }
const rect = (x, y, w, h, color, radius = 0) => ({ type: 'rect', x, y, w, h, color, radius })
const image = (name, x, y, size) => ({ type: 'image', x, y, w: size, h: size, src: `${name}.png` })
const tap = (src, x, y, w, h, action) => ({ type: 'tap', src, x, y, w, h, action })
const button = (label, x, y, w, action, extra) => ({ type: 'button', x, y, w, h: 60, text: label, action, ...extra })
const pair = (label, value, y, labelW, color = COLOR.main) => [
  text(label, y, 32, 21, COLOR.dim, { w: labelW }),
  text(value, y, 32, 20, color, { bold: true, x: X + labelW, w: W - labelW, align: 'right' }),
]

// The font's digits differ in width, so each gets its own box and a countdown does not shake.
function digits(value, y, size, color) {
  const w = Math.round(size * 0.72)
  const gap = Math.round(size * 0.32)
  const total = [...value].reduce((sum, c) => sum + (c === ':' ? gap : w), 0)
  let x = Math.round(195 - total / 2)
  return [...value].map((c) => {
    const op = centered(c, y, Math.round(size * 1.3), size, color, { x, w: c === ':' ? gap : w, bold: true })
    x += op.w
    return op
  })
}

const NOT_LOADED = 'Chưa tải được từ Mac. Xem màn Kết nối.'
const notLoaded = (title) => [heading(title), centered('Chưa có dữ liệu', 170, 44, 26, COLOR.main),
  paragraph(NOT_LOADED, 220, 60, 21, COLOR.dim)]
const footer = (value, color = COLOR.dim) => centered(value, 392, 28, 18, color, { x: 60, w: 270 })
const fresh = (cache, problem) => (problem ? footer(`${problem.title} · số cũ ${clock(cache.at)}`, COLOR.warn)
  : footer(`cập nhật ${clock(cache.at)}`))

// ---- Jobs ----

export function jobStatus(job, now) {
  const head = job.code === 0 ? 'xong' : `lỗi ${job.code}`
  return `${head} · ${durationText(job.ms)} · ${whenText(job.end, now)}`
}

const JOB_ROWS = 4

function jobRow(job, y, now) {
  const ok = job.code === 0
  return [
    rect(25, y, 340, 72, COLOR.row, 20),
    image(ok ? 'ic_ok' : 'ic_fail', 41, y + 20, 32),
    text(cut(job.name, 20), y + 5, 34, 22, COLOR.main, { x: 86, w: 264, bold: true }),
    text(jobStatus(job, now), y + 37, 28, 18, ok ? COLOR.dim : COLOR.red, { x: 86, w: 264 }),
  ]
}

function jobsScreen({ cache, now, problem }) {
  if (!cache) {
    return [
      heading('Mac Link'),
      centered(problem ? problem.title : 'Đang tải…', 130, 44, 27, problem ? COLOR.warn : COLOR.main, { bold: true }),
      paragraph(problem ? problem.hint : '', 180, 130, 21, COLOR.dim),
      footer('vuốt lên để xem thêm'),
    ]
  }
  const ops = [heading('Việc chạy xong')]
  if (!cache.jobs.length) {
    ops.push(centered('Chưa có việc nào', 120, 44, 26, COLOR.main, { bold: true }),
      paragraph('Trên Mac, chạy lệnh qua notify:', 172, 32, 20, COLOR.dim),
      centered('notify.mjs -- npm test', 208, 34, 21, COLOR.accent, { x: 40, w: 310 }),
      paragraph('Xong là đồng hồ rung (khi app đang mở).', 252, 60, 20, COLOR.dim))
  }
  cache.jobs.slice(0, JOB_ROWS).forEach((job, i) => ops.push(...jobRow(job, 66 + i * 80, now)))
  return [...ops, fresh(cache, problem)]
}

// ---- Calendar ----

const CALENDAR_HELP = {
  loading: ['Đang đọc Lịch…', 'Lần đầu Mac sẽ hỏi quyền xem Lịch: bấm Cho phép trên Mac.'],
  undecided: ['Mac đang hỏi quyền', 'Trên Mac bấm Cho phép ở hộp thoại Lịch, hoặc chạy node mac/calendar.mjs trong Terminal.'],
  denied: ['Chưa có quyền Lịch', 'Trên Mac: Cài đặt hệ thống › Quyền riêng tư & Bảo mật › Lịch › bật Toàn quyền cho Terminal.'],
  error: ['Không đọc được Lịch', 'Chạy node mac/calendar.mjs trên Mac để xem lỗi.'],
}
CALENDAR_HELP.restricted = CALENDAR_HELP.denied
CALENDAR_HELP.write_only = CALENDAR_HELP.denied

// Minutes until it starts, or until it ends once it has started.
export function countdown(event, now) {
  const live = event.start <= now
  const minutes = Math.max(0, Math.ceil(((live ? event.end : event.start) - now) / MINUTE))
  if (minutes < 100) return { live, value: `${minutes}`, unit: live ? 'phút còn lại' : 'phút nữa' }
  return { live, value: `${Math.floor(minutes / 60)}:${pad(minutes % 60)}`, unit: live ? 'giờ còn lại' : 'giờ nữa' }
}

export const upcoming = (cache, now) =>
  (cache && cache.calendar.status === 'ok' ? cache.calendar.events.filter((e) => e.end > now) : [])

const span = (e) => `${clock(e.start)} – ${clock(e.end)}`

function calendarScreen({ cache, now, problem }) {
  const title = 'Lịch hôm nay'
  if (!cache) return notLoaded(title)
  const { status } = cache.calendar
  if (status !== 'ok') {
    const [head, hint] = CALENDAR_HELP[status] || CALENDAR_HELP.error
    return [heading(title), centered(head, 120, 44, 26, status === 'loading' ? COLOR.main : COLOR.warn, { bold: true }),
      paragraph(hint, 172, 150, 21, COLOR.dim), fresh(cache, problem)]
  }
  const events = upcoming(cache, now)
  if (!events.length) {
    return [heading(title), centered('Hết họp hôm nay', 150, 44, 27, COLOR.main, { bold: true }),
      paragraph('Không còn cuộc họp nào có giờ trong Lịch của Mac.', 202, 60, 20, COLOR.dim), fresh(cache, problem)]
  }
  const [next, ...rest] = events
  const left = countdown(next, now)
  return [heading(title),
    centered(cut(next.title, 22), 68, 38, 24, COLOR.main, { bold: true, x: 40, w: 310 }),
    centered(left.live ? `đang họp · ${span(next)}` : span(next), 106, 30, 20, left.live ? COLOR.ok : COLOR.dim),
    ...digits(left.value, 134, 60, left.live ? COLOR.ok : COLOR.accent),
    centered(left.unit, 212, 30, 20, COLOR.soft),
    ...rest.slice(0, 3).flatMap((e, i) => [
      text(clock(e.start), 260 + i * 38, 32, 20, COLOR.accent, { w: 70, bold: true }),
      text(cut(e.title, 20), 260 + i * 38, 32, 20, COLOR.main, { x: X + 74, w: W - 74 }),
    ]),
    fresh(cache, problem),
  ]
}

// ---- Mac controls ----

export const CONFIRM = {
  lock: { title: 'Khoá Mac?', hint: 'Màn hình khoá ngay. Mở lại bằng mật khẩu hoặc Touch ID.', yes: 'Khoá' },
  display_sleep: { title: 'Tắt màn hình?', hint: 'Màn hình Mac tắt; bấm phím hoặc chạm trackpad để bật lại.', yes: 'Tắt' },
}

function controlTiles(muted) {
  return [
    ['lock', 'ic_lock', 'Khoá màn hình'],
    ['display_sleep', 'ic_display', 'Tắt màn hình'],
    muted ? ['unmute', 'ic_sound', 'Bật tiếng'] : ['mute', 'ic_mute', 'Tắt tiếng'],
    ['play_pause', 'ic_play', 'Phát / dừng'],
    ['volume_down', 'ic_vol_down', 'Nhỏ hơn'],
    ['volume_up', 'ic_vol_up', 'To hơn'],
  ]
}

function audioText(audio) {
  if (!audio) return 'Chưa biết âm lượng'
  const volume = audio.volume === null ? 'Âm lượng --' : `Âm lượng ${audio.volume}%`
  return audio.muted ? `${volume} · đang tắt tiếng` : volume
}

function controlScreen({ cache, confirm, sending }) {
  if (confirm) {
    const c = CONFIRM[confirm]
    return [heading('Điều khiển Mac'),
      centered(c.title, 110, 46, 30, COLOR.main, { bold: true }),
      paragraph(c.hint, 166, 90, 21, COLOR.dim),
      button('Huỷ', 40, 290, 150, { cancel: true }),
      button(c.yes, 200, 290, 150, { confirm: true }, { danger: true }),
    ]
  }
  const audio = cache && cache.audio
  return [heading('Điều khiển Mac'),
    ...controlTiles(audio && audio.muted).flatMap(([action, icon, label], i) => {
      const x = 33 + (i % 2) * 166
      const y = 68 + Math.floor(i / 2) * 92
      return [
        rect(x, y, 158, 84, COLOR.row, 22),
        image(icon, x + 63, y + 10, 32),
        centered(label, y + 46, 30, 19, COLOR.main, { x: x + 4, w: 150 }),
        tap('tap_ctl', x, y, 158, 84, { control: action }),
      ]
    }),
    centered(sending === 'control' ? 'Đang gửi tới Mac…' : audioText(audio), 346, 30, 19, sending ? COLOR.accent : COLOR.dim, { x: 50, w: 290 }),
  ]
}

const DONE = {
  lock: 'Đã khoá Mac', display_sleep: 'Đã tắt màn hình', mute: 'Đã tắt tiếng', unmute: 'Đã bật tiếng',
  play_pause: 'Đã bấm phát / dừng',
}

// What the toast says after the Mac answered (or did not).
export function actionToast(req, result) {
  if (!result.ok) return errorText(result).title
  if (result.result === 'permission') return 'Mac chưa cho phép.\nBật Trợ năng cho Terminal (xem README).'
  if (result.result === 'busy') return 'Mac đang làm lệnh trước'
  if (result.result !== 'done') return req.method === 'NOTE' ? 'Không ghi được' : 'Mac không làm được lệnh này'
  if (req.method === 'NOTE') return `Đã ghi: ${PRESETS[req.preset]}`
  if (req.method === 'TICK') return req.done ? 'Đã đánh dấu' : 'Đã bỏ đánh dấu'
  if (DONE[req.action]) return DONE[req.action]
  return audioText(result.audio)
}

// ---- Lists ----

const LIST_ROWS = 4

function listsScreen({ cache }) {
  const title = 'Danh sách'
  if (!cache) return notLoaded(title)
  if (!cache.lists.length) {
    return [heading(title), centered('Chưa có danh sách', 120, 44, 26, COLOR.main, { bold: true }),
      paragraph('Trên Mac, ví dụ:', 172, 32, 20, COLOR.dim),
      centered('list.mjs add đi-chợ Sữa', 208, 34, 21, COLOR.accent, { x: 40, w: 310 }),
      paragraph('Hoặc sửa file JSON trong ~/.mac-link/lists.', 252, 60, 20, COLOR.dim)]
  }
  return [heading(title), ...cache.lists.slice(0, LIST_ROWS).flatMap((list, i) => {
    const y = 66 + i * 80
    const left = list.items.filter((it) => !it.done).length
    return [
      rect(25, y, 340, 72, COLOR.row, 20),
      rect(39, y + 18, 6, 36, left ? COLOR.accent : COLOR.track, 3),
      text(cut(listTitle(list.name), 16), y + 5, 34, 22, COLOR.main, { x: 58, w: 200, bold: true }),
      text(list.items.length ? (left ? `còn ${left} việc` : 'xong hết') : 'trống', y + 37, 28, 18, COLOR.dim, { x: 58, w: 200 }),
      text(`${list.items.length - left}/${list.items.length}`, y + 14, 44, 26, left ? COLOR.accent : COLOR.ok, { x: 258, w: 90, bold: true, align: 'right' }),
      tap('tap_row', 25, y, 340, 72, { open: list.name }),
    ]
  })]
}

// One tall page that scrolls freely.
export function buildList(list) {
  if (!list) return [GLOW, heading('Danh sách'), centered('Danh sách đã bị xoá', 170, 44, 24, COLOR.main)]
  const left = list.items.filter((it) => !it.done).length
  const ops = [GLOW, heading(cut(listTitle(list.name), 18)),
    centered(list.items.length ? `còn ${left} / ${list.items.length} · chạm để đánh dấu` : 'Danh sách trống', 62, 30, 19, COLOR.dim)]
  list.items.forEach((item, i) => {
    const y = 104 + i * 84
    ops.push(
      rect(25, y, 340, 76, COLOR.row, 20),
      image(item.done ? 'ic_checked' : 'ic_box', 41, y + 22, 32),
      // Short items sit in the middle of the row; long ones wrap onto two lines.
      item.text.length <= 22
        ? text(item.text, y + 8, 60, 21, item.done ? COLOR.dim : COLOR.main, { x: 86, w: 264 })
        : paragraph(cut(item.text, 44), y + 8, 60, 20, item.done ? COLOR.dim : COLOR.main, { x: 86, w: 264, align: 'left' }),
      tap('tap_item', 25, y, 340, 76, { tick: i }),
    )
  })
  const end = 104 + list.items.length * 84
  return [...ops, centered('Vuốt phải để quay lại', end + 6, 60, 19, COLOR.dim)]
}

// ---- Quick notes ----

const NOTE_ICONS = ['ic_call', 'ic_pr', 'ic_cart', 'ic_idea']

function notesScreen({ sending }) {
  return [heading('Ghi nhanh'),
    ...PRESETS.flatMap((label, i) => {
      const x = 33 + (i % 2) * 166
      const y = 68 + Math.floor(i / 2) * 140
      return [
        rect(x, y, 158, 130, COLOR.row, 26),
        image(NOTE_ICONS[i], x + 59, y + 22, 40),
        centered(label, y + 74, 34, 21, COLOR.main, { x: x + 4, w: 150, bold: true }),
        tap('tap_tile', x, y, 158, 130, { note: i }),
      ]
    }),
    centered(sending === 'note' ? 'Đang ghi…' : 'Ghi kèm giờ vào notes.md', 352, 30, 19,
      sending === 'note' ? COLOR.accent : COLOR.dim, { x: 50, w: 290 }),
  ]
}

// ---- Connection ----

function connectionScreen({ cache, now, problem, busy, errors, ms, total, settings }) {
  const age = cache && Math.max(0, Math.round((now - cache.at) / 1000))
  const hint = problem
    ? `${problem.title}. ${problem.hint}`
    : `Hỏi lại mỗi ${settings.poll} giây. Chỉ cập nhật và rung khi app đang mở.`
  return [heading('Kết nối'),
    ...pair('Trạng thái', busy ? 'đang hỏi…' : problem ? `lỗi${problem.detail ? ` (${cut(problem.detail, 14)})` : ''}` : 'tốt', 66, 118,
      problem ? COLOR.warn : COLOR.main),
    ...pair('Lần cuối tốt', cache ? `${clock(cache.at)} · ${ageText(age)}` : 'chưa có', 100, 128),
    ...pair('Lỗi liên tiếp', `${errors || 0}`, 134, 160, errors ? COLOR.warn : COLOR.main),
    ...pair('Mac / tổng', total ? `${ms || 0} / ${total} ms` : '--', 168, 134),
    paragraph(hint, 210, 140, 20, problem ? COLOR.warn : COLOR.dim),
    button('Làm mới', 40, 364, 150, { refresh: true }),
    button('Cài đặt', 200, 364, 150, { page: 'page/settings' }),
  ]
}

const SCREENS = [jobsScreen, calendarScreen, controlScreen, listsScreen, notesScreen, connectionScreen]
export const SCREEN_COUNT = SCREENS.length
export const SCREEN_OF = { jobs: 0, calendar: 1, control: 2, lists: 3, notes: 4, connection: 5 }

// Stacks screens vertically and adds page dots on the right edge.
function stack(screens) {
  const top = 225 - (screens.length * 18 - 10) / 2
  return screens.flatMap((ops, i) => [
    GLOW,
    ...ops,
    ...screens.map((_, n) => rect(374, top + n * 18, 8, 8, n === i ? COLOR.accent : COLOR.track, 4)),
  ].map((op) => ({ ...op, y: op.y + i * SCREEN_H })))
}

// state: { cache: { at, jobs, calendar, lists, audio } | null, error: result | null,
//          errors, busy, ms, total, settings, confirm: action | null, sending: 'control' | 'note' | null }
export function buildScreens(state, now) {
  const input = { ...state, now, problem: state.error && errorText(state.error) }
  return stack(SCREENS.map((build) => build(input)))
}

export function buildSettings(settings) {
  return [
    GLOW,
    heading('Cài đặt'),
    paragraph('Bấm để đổi. Chỉ hỏi Mac và rung khi app đang mở.', 66, 60, 19, COLOR.dim),
    ...OPTIONS.flatMap(({ key, label, text: format }, i) => {
      const y = 136 + i * 94
      const value = settings[key]
      return [
        rect(25, y, 340, 84, COLOR.row, 20),
        text(label, y + 9, 36, 22, COLOR.main, { x: X + 8, w: 300, bold: true }),
        text(format(value), y + 45, 30, 20, value === 'off' ? COLOR.dim : COLOR.accent, { x: X + 8, w: 300 }),
        tap('tap_set', 25, y, 340, 84, { change: key }),
      ]
    }),
    centered('Vuốt phải để quay lại', 136 + OPTIONS.length * 94 + 6, 60, 19, COLOR.dim),
  ]
}

// Swipe widget: it cannot fetch, so it shows what the app saved and says how old it is.
// The countdown runs on the watch clock. A tap anywhere opens the app.
export function buildWidget(cache, now) {
  const open = tap('tap_full', 0, 0, 390, 450, { app: true })
  if (!cache) {
    return [GLOW, centered('Mac Link', 150, 44, 28, COLOR.main, { bold: true }), centered('Chạm để tải lần đầu', 200, 36, 21, COLOR.dim), open]
  }
  const ops = [GLOW]
  const [next] = upcoming(cache, now)
  if (next) {
    const left = countdown(next, now)
    ops.push(
      centered(left.live ? 'Đang họp' : `Họp lúc ${clock(next.start)}`, 40, 30, 20, left.live ? COLOR.ok : COLOR.soft, { x: 60, w: 270 }),
      centered(cut(next.title, 20), 72, 40, 26, COLOR.main, { bold: true, x: 40, w: 310 }),
      ...digits(left.value, 108, 66, left.live ? COLOR.ok : COLOR.accent),
      centered(left.unit, 194, 30, 20, COLOR.soft),
    )
  } else {
    const calm = cache.calendar.status === 'ok'
    ops.push(
      centered('Lịch hôm nay', 40, 30, 20, COLOR.soft, { x: 60, w: 270 }),
      centered(calm ? 'Hết họp' : 'Chưa xem được Lịch', 100, 50, calm ? 34 : 26, calm ? COLOR.main : COLOR.warn, { bold: true }),
      centered(calm ? 'không còn cuộc họp có giờ' : 'mở app để xem cách sửa', 156, 30, 20, COLOR.dim),
    )
  }
  const [job] = cache.jobs
  if (job) ops.push(...jobRow(job, 248, now))
  else ops.push(rect(25, 248, 340, 72, COLOR.row, 20), centered('Chưa có việc nào chạy xong', 270, 30, 19, COLOR.dim, { x: 40, w: 310 }))
  const passed = Math.max(0, Math.round((now - cache.at) / 1000))
  ops.push(
    centered(audioText(cache.audio), 332, 30, 18, COLOR.dim, { x: 50, w: 290 }),
    footer(passed < 120 ? `số lúc ${clock(cache.at)}` : `số ${ageText(passed)} trước`, passed > 1800 ? COLOR.warn : COLOR.dim),
    open,
  )
  return ops
}
