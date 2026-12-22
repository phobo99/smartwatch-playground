// Turns app state into flat lists of draw operations. The pages and the mockup
// renderer both draw these lists, and they can be tested without a watch.
// { type: text | rect | image | button | tap | qr, x, y, w, h, ..., action? }
import { applySettings, isStale, LISTS, oldestReview, shownLists } from './model.js'
import { ageText, charsIn, cut, formatTime, lineHeight, textWidth, width, wrap } from './text.js'

export const COLOR = {
  main: 0xffffff, dim: 0x9a9aa2, accent: 0x8a93ff, good: 0x4be0a0, red: 0xff5a5f, amber: 0xffc145,
  button: 0x2a2a30, press: 0x4a4a52, row: 0x17171b, ink: 0x0a0c20,
}
export const SCREEN_H = 450

const X = 36
const W = 318
const RIGHT = X + W
const SMALL = 20
const BODY = 23
const ROW = { x: 25, w: 340, h: 84, gap: 10 }
const BIG_ROW_H = 128
const HOME_ROWS = 3

const CI = {
  failing: ['CI lỗi', COLOR.red, 'lỗi'],
  pending: ['CI đang chạy', COLOR.amber, 'chạy'],
  passing: ['CI đạt', COLOR.good, 'đạt'],
  none: ['không có CI', COLOR.dim],
  unknown: ['CI ?', COLOR.amber],
}
const DECISION = {
  approved: ['đã duyệt', COLOR.good],
  changes: ['cần sửa', COLOR.red],
  required: ['chờ review', COLOR.amber],
  none: ['không yêu cầu', COLOR.dim],
  unknown: ['không có quyền', COLOR.dim],
}
const MERGE = {
  mergeable: ['không xung đột', COLOR.good],
  conflicting: ['xung đột', COLOR.red],
  unknown: ['đang tính', COLOR.amber],
}
const STATE = { open: ['đang mở', COLOR.good], merged: ['đã merge', COLOR.accent], closed: ['đã đóng', COLOR.red] }

const LIST = {
  review: { name: 'Chờ bạn review', short: 'review' },
  mine: { name: 'PR của tôi', short: 'của tôi' },
  own: { name: 'PR khác ở repo tôi', short: 'repo tôi' },
}

const ERRORS = {
  no_token: ['Chưa có token', 'Mở app Zepp trên điện thoại, vào cài đặt của PR Radar.'],
  auth: ['Token hết hạn / sai', 'Tạo token mới rồi nhập lại trong app Zepp.'],
  rate: ['GitHub giới hạn', 'Đã gọi quá nhiều lần.'],
  network: ['Không có mạng', 'Kiểm tra mạng trên điện thoại.'],
  forbidden: ['Token thiếu quyền', 'Kiểm tra quyền và tổ chức của token.'],
  missing: ['Không thấy PR', 'PR đã xóa hoặc token không đọc được repo này.'],
  filter: ['Bộ lọc sai', 'Sửa lại trong app Zepp. Tối đa 6 mục.'],
  phone: ['Mất nối điện thoại', 'Bật Bluetooth và mở app Zepp.'],
  github: ['GitHub báo lỗi', 'Thử lại sau vài phút.'],
}

function errorText(error, now) {
  const [title, hint] = ERRORS[error.code] || ERRORS.github
  return { title, hint: error.retryAt ? `Thử lại lúc ${formatTime(error.retryAt, now)}.` : hint }
}

const text = (value, y, size, color, extra) => ({
  type: 'text', x: X, y, w: W, h: lineHeight(size), text: value, size, color, align: 'left', bold: size >= 22, ...extra,
})
const center = { align: 'center' }
const GLOW = { type: 'image', src: 'glow', x: 0, y: 0, w: 390, h: 230 }
const heading = (value) => text(value, 24, BODY, COLOR.main, center)
const rect = (x, y, w, h, color, radius) => ({ type: 'rect', x, y, w, h, color, radius })
const button = (value, y, action, extra) => ({
  type: 'button', x: X, y, w: W, h: 64, text: value, size: BODY, color: COLOR.main, action, ...extra,
})
const lines = (value, y, size, color, maxLines, extra) =>
  wrap(value, charsIn(W, size), maxLines).map((line, i) => text(line, y + i * lineHeight(size), size, color, extra))
const bottomOf = (ops) => Math.max(...ops.map((op) => op.y + op.h))

// Two texts on one line. The right one is shown in full, the left one gives way.
function pair(left, right, y, leftColor, rightColor, cutLeft = cut, box = { x: X, w: W }) {
  const rightW = right ? textWidth(right, SMALL) : 0
  const leftW = box.w - (right ? rightW + 10 : 0)
  return [
    text(cutLeft(left, charsIn(leftW, SMALL)), y, SMALL, leftColor, { x: box.x, w: leftW }),
    ...(right ? [text(right, y, SMALL, rightColor, { x: box.x + box.w - rightW, w: rightW, align: 'right', bold: true })] : []),
  ]
}

// Data saved by v1 has no dates, so its first PR stands in for the oldest.
const longestWaiting = (data) => oldestReview(data) || (data.review && data.review.items[0])
const noReview = (data) => (data.review ? 'không có PR chờ bạn' : 'chưa có dữ liệu')
const countOf = (list) => (!list ? '–' : list.total > 999 ? '999+' : String(list.total))
const cutRepo = (pr) => (repo, max) => `${cut(repo, max - width(`#${pr.number}`))}#${pr.number}`
const shortRepo = (pr) => pr.repo.split('/').pop()
const titleOf = (pr) => (pr.draft ? `nháp: ${pr.title}` : pr.title)
const openPr = (pr) => ({ open: { repo: pr.repo, number: pr.number } })
const age = (pr, field, now) => (pr[field] ? ageText(pr[field] * 1000, now) : '')

// Inside a card. The strip on the left has the colour of the CI state.
const IN = { x: 48, w: 304 }
const strip = (pr, y, h) => rect(33, y + 20, 5, h - 40, (CI[pr.ci] || CI.none)[1], 2)

// The short row used on the home screens. kind decides what matters most: age or CI.
function smallRow(pr, kind, y, settings, now) {
  const stale = isStale(pr, settings.stale, now)
  const [right, color] = kind === 'review'
    ? [age(pr, settings.sort === 'updated' ? 'updated' : 'created', now), stale ? COLOR.amber : COLOR.dim]
    : kind === 'oldest' ? [age(pr, 'created', now), stale ? COLOR.amber : COLOR.dim]
      : CI[pr.ci] || ['', COLOR.dim]
  return [
    rect(ROW.x, y, ROW.w, ROW.h, COLOR.row, 20),
    strip(pr, y, ROW.h),
    text(cut(titleOf(pr), charsIn(IN.w, 22)), y + 9, 22, COLOR.main, IN),
    ...pair(shortRepo(pr), right, y + 46, COLOR.dim, color, cutRepo(pr), IN),
    { type: 'tap', src: 'tap', x: ROW.x, y, w: ROW.w, h: ROW.h, action: openPr(pr) },
  ]
}

function bigRow(pr, kind, y, settings, now) {
  const stale = isStale(pr, settings.stale, now)
  const [ci, ciColor] = CI[pr.ci] || ['', COLOR.dim]
  const decided = kind === 'mine' && ['approved', 'changes'].includes(pr.decision)
  const [side, sideColor] = decided ? DECISION[pr.decision]
    : kind === 'mine' ? ['', 0] : [cut(pr.author || '', 12), COLOR.dim]
  const field = settings.sort === 'updated' ? 'updated' : 'created'
  const when = pr[field] ? `${field === 'updated' ? 'sửa' : 'mở'} ${age(pr, field, now)}` : ''
  return [
    rect(ROW.x, y, ROW.w, BIG_ROW_H, COLOR.row, 20),
    strip(pr, y, BIG_ROW_H),
    ...wrap(titleOf(pr), charsIn(IN.w, 21), 2).map((line, i) => text(line, y + 6 + i * 30, 21, COLOR.main, { ...IN, bold: true })),
    ...pair(shortRepo(pr), side, y + 66, COLOR.dim, sideColor, cutRepo(pr), IN),
    ...pair(when, ci, y + 94, stale ? COLOR.amber : COLOR.dim, ciColor, cut, IN),
    { type: 'tap', src: 'tap_big', x: ROW.x, y, w: ROW.w, h: BIG_ROW_H, action: openPr(pr) },
  ]
}

// A coloured bar with one part per CI state, and a legend below it.
function ciSummary(data, y) {
  const lists = [data.mine, data.own].filter(Boolean)
  const items = lists.flatMap((list) => list.items)
  if (!items.length) return [text('chưa có PR để xem CI', y + 8, SMALL, COLOR.dim)]
  const total = lists.reduce((sum, list) => sum + list.total, 0)
  const parts = ['failing', 'pending', 'passing'].map((state) =>
    ({ n: items.filter((pr) => pr.ci === state).length, color: CI[state][1], label: CI[state][2] }))
  parts.push({ n: items.length - parts.reduce((sum, p) => sum + p.n, 0), color: COLOR.dim, label: 'khác' })
  const used = parts.filter((p) => p.n)

  const ops = [text(`CI của ${items.length < total ? `${items.length} trên ${total}` : total} PR`, y, SMALL, COLOR.dim)]
  const unit = (W - (used.length - 1) * 4) / items.length
  let barX = X
  let labelX = X
  for (const p of used) {
    const w = Math.max(6, Math.floor(p.n * unit))
    const label = `${p.n} ${p.label}`
    ops.push(rect(barX, y + 32, Math.min(w, RIGHT - barX), 14, p.color, 7))
    ops.push(text(label, y + 48, SMALL, p.color, { x: labelX, w: textWidth(label, SMALL) }))
    barX += w + 4
    labelX += textWidth(label, SMALL) + 4
  }
  return ops
}

function statusLine({ updatedAt, error, loading, news }, now) {
  if (loading) return ['đang tải…', COLOR.dim]
  if (error) return [errorText(error, now).title, COLOR.amber]
  const fresh = news ? [news.review && `${news.review} review`, news.failing && `${news.failing} CI lỗi`].filter(Boolean) : []
  if (fresh.length) return [`mới: ${fresh.join(', ')}`, COLOR.amber]
  return [`cập nhật ${formatTime(updatedAt, now)}`, COLOR.dim]
}

function overview(state, data, now) {
  const { settings, updatedAt, error, loading } = state
  const ops = [heading('PR Radar')]
  if (!state.data) {
    const { title, hint } = loading || !error ? { title: 'Đang tải…', hint: 'Đang hỏi GitHub qua điện thoại.' } : errorText(error, now)
    return [
      ...ops,
      ...lines(title, 130, BODY, loading ? COLOR.main : COLOR.amber, 1, center),
      ...lines(hint, 176, SMALL, COLOR.dim, 3, center),
      button('Làm mới', 300, { refresh: true }),
    ]
  }

  const lists = shownLists(settings)
  const w = Math.floor((W - (lists.length - 1) * 9) / lists.length)
  lists.forEach((name, i) => {
    const x = X + i * (w + 9)
    ops.push(button(countOf(data[name]), 56, { list: name }, { x, w, size: 34 }))
    ops.push(text(LIST[name].short, 122, SMALL, COLOR.dim, { x, w, ...center }))
  })
  if (data.mine || data.own) ops.push(...ciSummary(data, 158))

  if (settings.review) {
    const old = longestWaiting(data)
    ops.push(text('Chờ lâu nhất', 240, SMALL, COLOR.dim))
    ops.push(...(old
      ? smallRow(old, 'oldest', 270, settings, now)
      : [text(noReview(data), 290, BODY, COLOR.main)]))
  }
  const [status, color] = statusLine(state, now)
  ops.push(text(cut(status, charsIn(W, SMALL)), 364, SMALL, color, center))
  ops.push(text(error && !loading ? `số cũ ${formatTime(updatedAt, now)}` : 'vuốt lên', 396, 18, COLOR.dim, center))
  return ops
}

const listHeading = (name, list) => heading(`${LIST[name].name}${list ? ` (${list.total})` : ''}`)

function listScreen(name, { settings, loading }, data, now) {
  const list = data[name]
  const ops = [listHeading(name, list)]
  if (!list || !list.items.length) {
    const empty = list ? 'không có PR nào' : loading ? 'đang tải…' : 'chưa có dữ liệu'
    return [...ops, text(empty, 200, BODY, COLOR.main, center)]
  }
  list.items.slice(0, HOME_ROWS).forEach((pr, i) =>
    ops.push(...smallRow(pr, name, 66 + i * (ROW.h + ROW.gap), settings, now)))
  ops.push(button('Xem chi tiết', 360, { list: name }, { x: 75, w: 240 }))
  return ops
}

function connection({ settings, updatedAt, login, limit, ms, error, loading }, now) {
  const problem = error && !loading && errorText(error, now)
  const rows = [
    ['Trạng thái', loading ? 'đang hỏi…' : problem ? 'lỗi' : 'tốt', problem ? COLOR.amber : COLOR.good],
    ['Tài khoản', login ? cut(login, 14) : '–'],
    ['Cập nhật', updatedAt ? formatTime(updatedAt, now) : '–'],
    ['Phản hồi', ms ? `${(ms / 1000).toFixed(1)} giây` : '–'],
    ['Còn lượt', limit ? `${limit.remaining}/${limit.limit}` : '–',
      limit && limit.remaining < limit.limit / 10 ? COLOR.amber : COLOR.main],
    ['Đặt lại lúc', limit ? formatTime(limit.resetAt, now) : '–'],
  ]
  return [
    heading('Kết nối'),
    ...rows.flatMap(([label, value, color = COLOR.main], i) => pair(label, value, 62 + i * 33, COLOR.dim, color)),
    ...(problem
      ? lines(`${problem.title}. ${problem.hint}`, 268, SMALL, COLOR.amber, 3, center)
      : lines(settings.auto ? 'Tự làm mới mỗi phút khi app đang mở.' : 'Chỉ làm mới khi mở app hoặc bấm nút.',
        268, SMALL, COLOR.dim, 3, center)),
    button('Làm mới', 360, { refresh: true }, { x: 42, w: 148 }),
    button('Cài đặt', 360, { settings: true }, { x: 200, w: 148 }),
  ]
}

export const screenCount = (settings) => shownLists(settings).length + 2

// state: { settings, data, updatedAt, login, limit, ms, error, loading, news }
// Returns the home screens stacked vertically.
export function buildHome(state, now) {
  const data = applySettings(state.data, state.settings)
  const screens = [
    overview(state, data, now),
    ...shownLists(state.settings).map((name) => listScreen(name, state, data, now)),
    connection(state, now),
  ]
  const dotsTop = 225 - screens.length * 9
  return screens.flatMap((ops, i) => [
    GLOW,
    ...ops,
    ...screens.map((_, n) => rect(376, dotsTop + n * 18, 8, 8, n === i ? COLOR.accent : COLOR.button, 4)),
  ].map((op) => ({ ...op, y: op.y + i * SCREEN_H })))
}

// Empty space so the last line can scroll clear of the rounded corners.
const spacer = (y) => text(' ', y, 40, COLOR.dim, { h: 50 })

export function buildList(name, { settings, data, updatedAt }, now) {
  const kind = LISTS.includes(name) ? name : 'review'
  const list = applySettings(data, { ...settings, [kind]: true })[kind]
  const ops = [GLOW, listHeading(kind, list)]
  if (!list || !list.items.length) {
    return [...ops, text(list ? 'không có PR nào' : 'chưa có dữ liệu', 200, BODY, COLOR.main, center)]
  }
  ops.push(text(`cập nhật ${formatTime(updatedAt, now)}`, 58, 18, COLOR.dim, center))
  let y = 94
  for (const pr of list.items) {
    ops.push(...bigRow(pr, kind, y, settings, now))
    y += BIG_ROW_H + ROW.gap
  }
  const hidden = list.total - list.items.length
  if (hidden > 0) {
    ops.push(text(`+${hidden} PR nữa trên GitHub`, y + 4, SMALL, COLOR.dim, center))
    y += 36
  }
  ops.push(spacer(y))
  return ops
}

export const prUrl = (pr) => `https://github.com/${pr.repo}/pull/${pr.number}`

// pr: { repo, number }. summary: the list item, shown until the detail arrives.
// saved: { detail, at } | null
export function buildDetail({ pr, summary, saved, settings, error, loading }, now) {
  const detail = saved && saved.detail
  const known = detail || summary
  const ops = [GLOW, ...lines(`${pr.repo}#${pr.number}`, 26, SMALL, COLOR.accent, 3, center)]
  const head = ops.slice(1)
  if (known) ops.push(...lines(known.title, bottomOf(head) + 8, BODY, COLOR.main, detail ? 6 : 3))

  let y = bottomOf(known ? ops.slice(1) : head) + 10
  const status = loading ? ['đang tải chi tiết…', COLOR.dim]
    : detail ? [`số liệu ${ageText(saved.at, now)}${now - saved.at < 60000 ? '' : ' trước'}`, error ? COLOR.amber : COLOR.dim]
      : ['', COLOR.dim]
  ops.push(text(status[0], y, SMALL, status[1]))
  y += 32
  if (error && !loading) {
    const { title, hint } = errorText(error, now)
    ops.push(...lines(`${title}. ${hint}`, y, SMALL, COLOR.amber, 4))
    y = bottomOf(ops) + 6
  }

  const row = (label, value, color = COLOR.main) => {
    ops.push(...pair(label, value, y, COLOR.dim, color))
    y += 36
  }
  // Fields GitHub refused to show say so instead of showing a wrong value.
  const field = (label, name, value, color) =>
    (detail.denied.includes(name) ? row(label, 'không có quyền', COLOR.dim) : row(label, value, color))
  const block = (label, value) => {
    ops.push(text(label, y, SMALL, COLOR.dim))
    ops.push(...lines(value, y + 28, SMALL, COLOR.main, 5))
    y = bottomOf(ops) + 8
  }

  if (known) {
    if (known.author) row('Tác giả', cut(known.author, 17))
    if (known.created) row('Đã mở', age(known, 'created', now))
    if (known.updated) {
      const stale = isStale(known, settings.stale, now)
      row('Sửa lần cuối', age(known, 'updated', now), stale ? COLOR.amber : COLOR.main)
    }
    if (detail) row('Trạng thái', ...(STATE[detail.state] || ['?', COLOR.amber]))
    row('Bản nháp', known.draft ? 'có' : 'không', known.draft ? COLOR.amber : COLOR.main)
    if (known.decision) row('Review', ...DECISION[known.decision])
    if (known.ci) row('CI', ...(known.ci === 'unknown' ? ['không đọc được', COLOR.amber] : [CI[known.ci][0].replace('CI ', ''), CI[known.ci][1]]))
  }
  if (detail) {
    if (detail.state === 'open') row('Merge', ...(MERGE[detail.mergeable] || MERGE.unknown))
    row('Dòng code', `+${detail.added} -${detail.removed}`)
    row('Số file', String(detail.files))
    field('Bình luận', 'totalCommentsCount', detail.comments === null ? '–' : String(detail.comments))
    if (detail.denied.includes('labels')) row('Nhãn', 'không có quyền', COLOR.dim)
    else if (!detail.labels.length) row('Nhãn', 'không có', COLOR.dim)
    else block('Nhãn', detail.labels.join(', ') + (detail.moreLabels ? ` +${detail.moreLabels}` : ''))
    block('Nhánh', `${detail.head} → ${detail.base}`)
  }

  y += 8
  ops.push(button('Làm mới', y, { refresh: true }))
  y += 88
  ops.push(text('Quét để mở PR', y, SMALL, COLOR.dim, center))
  ops.push({ type: 'qr', x: 65, y: y + 38, w: 260, h: 260, margin: 24, text: prUrl(pr) })
  ops.push(spacer(y + 310))
  return ops
}

const SORT_TEXT = { updated: 'Mới cập nhật', oldest: 'Cũ nhất', newest: 'Mới nhất' }

export function buildSettings(settings) {
  const ops = [GLOW, heading('Cài đặt')]
  let y = 64
  const label = (value) => {
    ops.push(text(value, y, SMALL, COLOR.dim))
    y += 32
  }
  const row = (value, name, on) => {
    ops.push(button(value, y, { change: name }, { size: 21, ...(on && { on, color: COLOR.ink }) }))
    y += 74
  }
  const check = (value, name) => row(`${value} · ${settings[name] ? 'bật' : 'tắt'}`, name, settings[name])

  label('Sắp xếp')
  row(SORT_TEXT[settings.sort], 'sort')
  label('Tô vàng khi không sửa')
  row(`Từ ${settings.stale} ngày`, 'stale')
  label('Danh sách hiện')
  for (const name of LISTS) check(LIST[name].name, name)
  label('Khác')
  check('Ẩn PR nháp', 'hideDrafts')
  check('Rung báo việc mới', 'vibrate')
  check('Tự làm mới mỗi phút', 'auto')
  ops.push(...lines('Tự làm mới giữ màn hình sáng nên tốn pin. Chỉ chạy ở màn hình chính của app.', y + 4, SMALL, COLOR.dim, 5))
  ops.push(spacer(bottomOf(ops)))
  return ops
}

// The swipe widget: one fixed screen, no scrolling.
export function buildWidget({ settings, data: saved, updatedAt }, now) {
  const open = { type: 'tap', src: 'tap_full', x: 0, y: 0, w: 390, h: 450, action: { app: true } }
  if (!saved) {
    return [GLOW, heading('PR Radar'), text('Chưa có dữ liệu', 170, BODY, COLOR.main, center), text('Chạm để tải lần đầu.', 212, SMALL, COLOR.dim, center), open]
  }
  const data = applySettings(saved, settings)
  const lists = shownLists(settings)
  const w = Math.floor((W - (lists.length - 1) * 9) / lists.length)
  const ops = [GLOW, heading('PR Radar')]
  lists.forEach((name, i) => {
    const at = { x: X + i * (w + 9), w, ...center }
    ops.push(rect(at.x, 66, w, 92, COLOR.row, 22))
    ops.push(text(countOf(data[name]), 70, 36, COLOR.main, at))
    ops.push(text(LIST[name].short, 122, 19, COLOR.accent, at))
  })
  if (data.mine || data.own) {
    const failing = [data.mine, data.own].flatMap((list) => (list ? list.items : [])).filter((pr) => pr.ci === 'failing').length
    ops.push(failing
      ? text(`${failing} PR lỗi CI`, 176, BODY, COLOR.red, center)
      : text('không có CI lỗi', 176, BODY, COLOR.good, center))
  }
  if (settings.review) {
    const old = longestWaiting(data)
    const stale = old && isStale(old, settings.stale, now)
    if (old) {
      ops.push(...pair('Chờ lâu nhất', age(old, 'created', now), 226, COLOR.dim, stale ? COLOR.amber : COLOR.dim))
      ops.push(...lines(titleOf(old), 258, SMALL, COLOR.main, 2, { bold: true }))
      ops.push(...pair(shortRepo(old), '', bottomOf(ops.slice(1)) + 1, COLOR.dim, 0, cutRepo(old)))
    } else {
      ops.push(text(noReview(data), 258, 21, COLOR.main, center))
    }
  }
  ops.push(text(`cập nhật ${formatTime(updatedAt, now)}`, 382, 19, COLOR.dim, center))
  ops.push(open)
  return ops
}
