// Pure functions that turn the loaded data into draw operations for draw.js:
// { type: text | rect | arc | image | tap | button, ...position, action? }
// Design size 390x450, corner radius 86.
import { BILL_CATEGORY, CATEGORIES, CHIPS, dateText, hhmm, MAX_AMOUNT, money, monthName, monthShort, short, step } from './money.js'
import { EARLY_DAYS, KINDS, MAX_BILLS, REMIND_HOUR, statusText } from './bills.js'

export const COLOR = {
  main: 0xffffff, dim: 0x9a9aa2, accent: 0xfb9a52, amber: 0xfbbf24, rose: 0xfb7185, past: 0x8a5a3e,
  red: 0xff5a5f, warn: 0x5a1e22, row: 0x17171b, track: 0x2a2a30, ink: 0x2a0d06, press: 0x4a4a52,
}
export const SCREEN_H = 450
export const SCREENS = 7

const X = 36
const W = 318
const DAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

const text = (value, y, h, size, color, extra) =>
  ({ type: 'text', x: X, y, w: W, h, text: `${value}`, size, color, align: 'left', ...extra })
const center = (value, y, h, size, color, extra) => text(value, y, h, size, color, { align: 'center', ...extra })
const rect = (x, y, w, h, color, radius) => ({ type: 'rect', x, y, w, h, color, radius })
const button = (value, x, y, w, h, action, extra) => ({ type: 'button', x, y, w, h, text: value, action, ...extra })
const image = (src, x, y, w, h) => ({ type: 'image', src, x, y, w, h })
const tap = (src, x, y, w, h, action) => ({ type: 'tap', src, x, y, w, h, action })
const glow = image('glow', 0, 0, 390, 230)
const title = (value) => center(value, 22, 38, 25, COLOR.main, { bold: true })
// Room under the last item of a scrolling page, so it clears the rounded corners.
const spacer = (y) => rect(170, y, 50, 1, 0x000000, 0)
const note = (value, y, h) => center(value, y, h, 19, COLOR.dim, { wrap: true })

// In tight places: exact under 1 triệu, else 1,25tr.
const fit = (n) => (n < 1000000 ? money(n) : short(n))

function bar(x, y, w, h, part, color) {
  const width = Math.round(w * Math.min(1, part))
  return [rect(x, y, w, h, COLOR.track, h / 2), ...(part > 0 ? [rect(x, y, Math.max(h, width), h, color, h / 2)] : [])]
}

function row(label, value, y, color = COLOR.main) {
  return [
    text(label, y, 34, 20, COLOR.dim, { w: 150 }),
    text(value, y, 34, 20, color, { x: X + 140, w: W - 140, align: 'right', bold: true }),
  ]
}

// ---- Home: log in three taps (category, amount, save) ----

const TILE = { w: 100, h: 86, top: 128, gap: 8 }
const tileAt = (i) => ({ x: X + (i % 3) * (TILE.w + 9), y: TILE.top + Math.floor(i / 3) * (TILE.h + TILE.gap) })

function tile(cat) {
  const { x, y } = tileAt(cat)
  return [
    rect(x, y, TILE.w, TILE.h, COLOR.row, 22),
    image(`ic_c${cat}`, x + 32, y + 10, 36, 36),
    center(CATEGORIES[cat], y + 50, 28, 18, COLOR.main, { x: x + 2, w: TILE.w - 4 }),
    tap('tap_tile', x, y, TILE.w, TILE.h, { open: 'page/amount', params: `c:${cat}` }),
  ]
}

// The wide tile next to "Khác".
function wide(icon, name, sub, subColor, action) {
  const x = X + TILE.w + 9
  const y = TILE.top + 2 * (TILE.h + TILE.gap)
  return [
    rect(x, y, 209, TILE.h, COLOR.row, 22),
    image(icon, x + 14, y + 27, 32, 32),
    text(name, y + 12, 32, 20, COLOR.main, { x: x + 56, w: 146, bold: true }),
    text(sub, y + 44, 28, 17, subColor, { x: x + 56, w: 146 }),
    ...(action ? [tap('tap_wide', x, y, 209, TILE.h, action)] : []),
  ]
}

function headerLine(d) {
  const month = `${monthShort(d.ym)}: ${short(d.month.total)}`
  if (!d.budget) return [center(`${monthName(d.ym)}: ${money(d.month.total)}`, 94, 30, 19, COLOR.dim)]
  const over = d.budget.todayLeft < 0
  const left = over ? `hôm nay vượt ${short(-d.budget.todayLeft)}` : `hôm nay còn ${short(d.budget.todayLeft)}`
  return [center(`${month} · ${left}`, 94, 30, 19, over ? COLOR.red : COLOR.dim)]
}

function nextBillTile(d) {
  const next = d.bills.find((s) => !s.paid)
  if (!d.bills.length) return wide('ic_bell', 'Hoá đơn', 'chưa có', COLOR.dim, { open: 'page/bills' })
  if (!next) return wide('ic_bell', 'Hoá đơn', 'đã trả hết', COLOR.dim, { open: 'page/bills' })
  return wide('ic_bell', KINDS[next.bill.k], statusText(next).toLowerCase(),
    next.days <= 0 ? COLOR.red : next.days <= EARLY_DAYS ? COLOR.amber : COLOR.dim, { open: 'page/bill', params: `${next.bill.k}` })
}

export function buildHome(d, isWidget) {
  const undo = d.last && wide('ic_undo', 'Hoàn tác', `${CATEGORIES[d.last[2]]} ${short(d.last[3])}`, COLOR.amber, { undo: true })
  return [
    ...(isWidget ? [glow, tap('tap_full', 0, 0, 390, 450, { open: 'page/index' })] : []),
    center('Hôm nay', 20, 28, 19, COLOR.dim),
    center(money(d.today.total), 46, 48, 38, COLOR.main, { bold: true }),
    ...headerLine(d),
    ...CATEGORIES.flatMap((_, cat) => tile(cat)),
    ...(isWidget ? nextBillTile(d)
      : undo || wide('ic_list', 'Hôm nay', d.today.count ? `${d.today.count} khoản` : 'chưa có khoản', COLOR.dim, { open: 'page/list' })),
  ]
}

// ---- Today ----

function entryRow(e, y, withTime) {
  const [, minute, cat, amount] = e
  return [
    rect(X, y, W, 52, COLOR.row, 18),
    image(`ic_c${cat}_s`, X + 12, y + 13, 26, 26),
    text(CATEGORIES[cat], y, 52, 19, COLOR.main, { x: X + 48, w: withTime ? 104 : 150 }),
    ...(withTime ? [text(hhmm(minute), y, 52, 17, COLOR.dim, { x: X + 152, w: 54 })] : []),
    text(fit(amount), y, 52, 19, COLOR.main, { x: X + 206, w: W - 218, align: 'right', bold: true }),
  ]
}

function todayOps(d) {
  const shown = d.today.list.slice(0, 4)
  return [
    title('Hôm nay'),
    center(money(d.today.total), 58, 42, 32, COLOR.main, { bold: true }),
    center(d.today.count ? `${d.today.count} khoản${d.today.count > 4 ? ', mới nhất ở trên' : ''}` : 'chưa có khoản nào', 98, 28, 19, COLOR.dim),
    ...(shown.length ? shown.flatMap((e, i) => entryRow(e, 132 + i * 60, true))
      : [note('Chọn một mục ở màn đầu để ghi khoản chi đầu tiên.', 170, 90)]),
    button('Chi tiết', 75, 372, 240, 60, { open: 'page/list' }),
  ]
}

// ---- By category ----

function categoryRows(cats, y0) {
  const max = Math.max(1, ...cats.map((c) => c.total))
  return cats.flatMap(({ cat, total }, i) => {
    const y = y0 + i * 36
    return [
      image(`ic_c${cat}_s`, X, y + 5, 26, 26),
      text(CATEGORIES[cat], y, 36, 19, total ? COLOR.main : COLOR.dim, { x: X + 34, w: 94 }),
      ...bar(X + 130, y + 13, 86, 10, total / max, COLOR.accent),
      text(total ? short(total) : '–', y, 36, 19, total ? COLOR.main : COLOR.dim, { x: X + 222, w: W - 222, align: 'right', bold: true }),
    ]
  })
}

const perDay = (total, days) => short(Math.round(total / Math.max(1, days)))

function weekOps(d) {
  return [
    title('Tuần này'),
    center(money(d.week.total), 54, 42, 30, COLOR.main, { bold: true }),
    ...categoryRows(d.week.cats, 100),
    center(`${dateText(d.week.from)} – ${dateText(d.week.to)} · TB ${perDay(d.week.total, d.week.days)}/ngày`, 356, 30, 18, COLOR.dim),
  ]
}

function monthOps(d) {
  return [
    title(monthName(d.ym)),
    center(money(d.month.total), 54, 42, 30, COLOR.main, { bold: true }),
    ...categoryRows(d.month.cats, 100),
    center(`${d.day} ngày · TB ${perDay(d.month.total, d.day)}/ngày`, 356, 30, 18, COLOR.dim),
  ]
}

/** A past (or this) month with Trước / Sau. */
export function buildMonth(ym, entries, cats, oldest, newest) {
  const total = cats.reduce((n, c) => n + c.total, 0)
  return [
    glow,
    title(`${monthName(ym)}/${ym.slice(0, 4)}`),
    center(money(total), 54, 42, 30, COLOR.main, { bold: true }),
    ...categoryRows(cats, 100),
    ...(ym > oldest ? [button('Trước', X, 362, 152, 60, { month: -1 })] : []),
    ...(ym < newest ? [button('Sau', X + 166, 362, 152, 60, { month: 1 })] : []),
  ]
}

// ---- Budget ----

const RING = { x: 102, y: 60, size: 186, line: 16 }

function ring(part, over) {
  const angle = Math.round(Math.max(0, Math.min(1, part)) * 360)
  return [
    image(over ? 'ring_red' : 'ring', RING.x, RING.y, RING.size, RING.size),
    ...(angle < 360 ? [{ type: 'arc', x: RING.x, y: RING.y, w: RING.size, h: RING.size, line: RING.line, from: angle - 90, to: 270, color: COLOR.track }] : []),
  ]
}

function budgetOps(d) {
  const b = d.budget
  if (!b) {
    return [
      title('Ngân sách'),
      center('Chưa đặt ngân sách', 120, 40, 24, COLOR.main, { bold: true }),
      note('Đặt số tiền cho cả tháng, app tính mỗi ngày còn được tiêu bao nhiêu.', 170, 120),
      button('Đặt ngân sách', 75, 320, 240, 64, { open: 'page/amount', params: 'g' }, { on: true }),
    ]
  }
  const over = b.left < 0
  const inside = { x: RING.x + 20, w: RING.size - 40 }
  const today = b.todayLeft < 0 ? `hôm nay vượt ${short(-b.todayLeft)}` : `hôm nay còn ${short(b.todayLeft)}`
  return [
    title('Ngân sách'),
    ...ring(b.spent / b.amount, over),
    center(over ? 'đã vượt' : 'còn lại', RING.y + 46, 28, 18, over ? COLOR.red : COLOR.dim, inside),
    center(short(Math.abs(b.left)), RING.y + 72, 44, 34, over ? COLOR.red : COLOR.main, { ...inside, bold: true }),
    center(`đã chi ${Math.min(999, Math.round((100 * b.spent) / b.amount))}%`, RING.y + 116, 28, 18, COLOR.dim, inside),
    over ? center('Đã hết ngân sách tháng', 252, 36, 23, COLOR.red, { bold: true })
      : center(`${short(b.perDay)} mỗi ngày`, 252, 36, 25, COLOR.amber, { bold: true }),
    center(over ? `${b.daysLeft} ngày nữa hết tháng` : `${today} · ${b.daysLeft} ngày`, 288, 30, 19, b.todayLeft < 0 ? COLOR.red : COLOR.dim),
    center(`${short(b.spent)} / ${short(b.amount)}`, 318, 30, 19, COLOR.dim),
    button('Đổi ngân sách', 75, 356, 240, 60, { open: 'page/amount', params: 'g' }),
  ]
}

// ---- 6 months ----

const CHART = { x: 39, col: 52, base: 290, bars: 150, top: 72 }

function trendOps(d) {
  const max = Math.max(1, ...d.trend.map((m) => m.total))
  const used = d.trend.filter((m) => m.total > 0)
  const avg = used.length ? Math.round(used.reduce((n, m) => n + m.total, 0) / used.length) : 0
  const top = d.trend.reduce((a, b) => (b.total > a.total ? b : a))
  return [
    title('6 tháng'),
    ...d.trend.flatMap((m, i) => {
      const x = CHART.x + i * CHART.col
      const h = m.total ? Math.max(8, Math.round((CHART.bars * m.total) / max)) : 3
      const now = i === d.trend.length - 1
      const cell = { x, w: CHART.col }
      return [
        center(m.total ? short(m.total) : '', CHART.base - h - 28, 26, 17, now ? COLOR.main : COLOR.dim, { x: x - 3, w: CHART.col + 6 }),
        rect(x + 11, CHART.base - h, 30, h, m.total ? (now ? COLOR.accent : COLOR.past) : COLOR.track, m.total ? 8 : 1),
        center(monthShort(m.ym), CHART.base + 4, 28, 19, now ? COLOR.main : COLOR.dim, cell),
        tap('tap_col', x, CHART.top, CHART.col, 250, { open: 'page/month', params: m.ym }),
      ]
    }),
    ...row('Trung bình', avg ? short(avg) : '–', 330),
    ...row('Cao nhất', top.total ? `${monthShort(top.ym)} · ${short(top.total)}` : '–', 364),
  ]
}

// ---- Bills ----

function billRow(s, y) {
  const { bill } = s
  const tone = s.paid ? COLOR.dim : s.days <= 0 ? COLOR.red : s.days <= EARLY_DAYS ? COLOR.amber : COLOR.main
  return [
    rect(X, y, W, 64, COLOR.row, 20),
    rect(X, y + 14, 5, 36, s.paid ? COLOR.track : tone === COLOR.main ? COLOR.accent : tone, 2),
    text(KINDS[bill.k], y + 6, 30, 20, s.paid ? COLOR.dim : COLOR.main, { x: X + 18, w: 160, bold: true }),
    text(`ngày ${dateText(s.due)}${bill.a ? ` · ${short(bill.a)}` : ''}`, y + 34, 26, 17, COLOR.dim, { x: X + 18, w: 168 }),
    text(statusText(s), y, 64, 18, tone, { x: X + 182, w: W - 196, align: 'right', bold: !s.paid }),
    tap('tap_row', X, y, W, 64, { open: 'page/bill', params: `${bill.k}` }),
  ]
}

const ALARM_TEXT = { denied: 'Chưa cho phép nhắc giờ', failed: 'Đồng hồ không đặt được nhắc' }

function billsOps(d) {
  if (!d.bills.length) {
    return [
      title('Hoá đơn'),
      center('Chưa có hoá đơn', 110, 40, 24, COLOR.main, { bold: true }),
      note(`Điện, nước, nhà, học phí... App nhắc trước ${EARLY_DAYS} ngày và đúng ngày hạn, lúc ${REMIND_HOUR}:00, cả khi app đóng.`, 156, 150),
      button('Thêm hoá đơn', 75, 320, 240, 64, { open: 'page/bill-add' }, { on: true }),
    ]
  }
  const unpaid = d.bills.filter((s) => !s.paid)
  const owed = unpaid.reduce((n, s) => n + s.bill.a, 0)
  const problem = ALARM_TEXT[d.alarms]
  return [
    title('Hoá đơn'),
    ...d.bills.slice(0, 3).flatMap((s, i) => billRow(s, 64 + i * 72)),
    problem ? center(problem, 280, 30, 19, COLOR.red)
      : center(`Đã trả ${d.bills.length - unpaid.length}/${d.bills.length}${owed ? ` · còn ${short(owed)}` : ''}`, 280, 30, 19, COLOR.dim),
    ...(problem === ALARM_TEXT.denied
      ? [button('Cho phép', X, 318, 152, 62, { allow: true }, { on: true }), button(`Tất cả (${d.bills.length})`, X + 166, 318, 152, 62, { open: 'page/bills' })]
      : [button(d.bills.length > 3 ? `Tất cả (${d.bills.length})` : 'Quản lý', 75, 318, 240, 62, { open: 'page/bills' })]),
  ]
}

/** One tall page that scrolls freely. */
export function buildBills(d) {
  const problem = ALARM_TEXT[d.alarms]
  const top = problem === ALARM_TEXT.denied ? 162 : problem ? 100 : 66
  const end = top + d.bills.length * 72
  return [
    glow,
    title('Hoá đơn'),
    ...(problem ? [
      center(problem, 62, 30, 19, COLOR.red),
      ...(problem === ALARM_TEXT.denied ? [button('Cho phép nhắc', 75, 92, 240, 60, { allow: true }, { on: true })] : []),
    ] : []),
    ...d.bills.flatMap((s, i) => billRow(s, top + i * 72)),
    ...(d.bills.length < MAX_BILLS ? [button('Thêm hoá đơn', 75, end + 4, 240, 62, { open: 'page/bill-add' }, { on: !d.bills.length })] : []),
    note(`Nhắc lúc ${REMIND_HOUR}:00, trước ${EARLY_DAYS} ngày và đúng ngày hạn. Ngày 31 là ngày cuối của tháng ngắn.`, end + 80, 90),
    spacer(end + 200),
  ]
}

export function buildBillAdd(d) {
  const added = d.cfg.bills.map((b) => b.k)
  const free = KINDS.map((name, k) => ({ name, k })).filter(({ k }) => added.indexOf(k) < 0)
  return [
    glow,
    title('Thêm hoá đơn'),
    ...(free.length ? free.map(({ name, k }, i) =>
      button(name, i % 2 ? X + 163 : X, 66 + Math.floor(i / 2) * 72, 155, 62, { add: k }, { size: 21 }))
      : [center('Đã có đủ 8 loại', 150, 40, 24, COLOR.main)]),
  ]
}

export function buildBill(s, armed) {
  if (!s) return [glow, center('Không còn hoá đơn này', 180, 44, 24, COLOR.main)]
  const { bill } = s
  const tone = s.paid ? COLOR.dim : s.days <= 0 ? COLOR.red : s.days <= EARLY_DAYS ? COLOR.amber : COLOR.dim
  const side = (name, x, by) => button(name, x, 100, 68, 66, { day: by }, { size: 26 })
  return [
    glow,
    title(KINDS[bill.k]),
    center(`${statusText(s)} · hạn ${dateText(s.due)}`, 60, 30, 20, tone),
    side('-', 30, -1),
    center('Hạn hằng tháng', 102, 28, 19, COLOR.dim, { x: 102, w: 186 }),
    center(`ngày ${bill.d}`, 128, 36, 25, COLOR.main, { x: 102, w: 186, bold: true }),
    side('+', 292, 1),
    button(`Số tiền: ${bill.a ? money(bill.a) : 'chưa đặt'}`, X, 180, W, 62, { open: 'page/amount', params: `b:${bill.k}` }),
    s.paid ? button('Bỏ đánh dấu đã trả', X, 254, W, 64, { unpay: true })
      : button(bill.a ? `Đã trả · ghi ${short(bill.a)}` : 'Đã trả', X, 254, W, 64, { pay: true }, { on: true }),
    armed ? button('Chạm lần nữa để xoá', 60, 330, 270, 62, { remove: true }, { danger: true })
      : button('Xoá hoá đơn', 75, 330, 240, 62, { remove: true }),
  ]
}

// ---- Amount entry: log a category, a bill's amount, or the budget ----

/** mode: { kind: 'c' | 'b' | 'g', index } */
export function buildAmount(mode, amount) {
  const chips = mode.kind === 'c' ? CHIPS.cat[mode.index] : mode.kind === 'b' ? CHIPS.bill : CHIPS.budget
  const name = mode.kind === 'c' ? CATEGORIES[mode.index] : mode.kind === 'b' ? `Tiền ${KINDS[mode.index].toLowerCase()}` : 'Ngân sách tháng'
  const down = step(amount, -1)
  const up = step(amount, 1)
  const save = mode.kind === 'g' && !amount ? 'Tắt ngân sách' : mode.kind === 'b' && !amount ? 'Không đặt số tiền' : 'Lưu'
  return [
    glow,
    ...(mode.kind === 'c' ? [image(`ic_c${mode.index}_s`, 62, 28, 26, 26)] : []),
    title(name),
    center(money(amount), 60, 56, amount >= 10000000 ? 40 : 44, amount ? COLOR.main : COLOR.dim, { bold: true }),
    ...(amount ? [button(`-${short(down)}`, X, 124, 100, 62, { by: -1 }), button('Xoá', X + 109, 124, 100, 62, { clear: true })] : []),
    ...(amount < MAX_AMOUNT ? [button(`+${short(up)}`, X + 218, 124, 100, 62, { by: 1 })] : []),
    ...chips.map((chip, i) => button(short(chip), X + (i % 3) * 109, 196 + Math.floor(i / 3) * 70, 100, 62, { add: chip })),
    amount || mode.kind !== 'c' ? button(save, X, 344, W, 62, { save: true }, { on: true })
      : center('Chọn số tiền rồi lưu', 344, 62, 20, COLOR.dim),
  ]
}

// ---- List of one day (free scrolling page); a tap arms a delete, a second tap does it ----

export function dayTitle(date, now) {
  const today = new Date(now)
  const ago = Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()) - date) / 86400000)
  return ago === 0 ? 'Hôm nay' : ago === 1 ? 'Hôm qua' : `${DAYS[date.getDay()]} ${dateText(date)}`
}

export function buildList(date, entries, now, armed, canBack, canNext) {
  const list = entries.slice().reverse()
  const total = entries.reduce((n, e) => n + e[3], 0)
  const end = 104 + list.length * 70
  return [
    glow,
    title(dayTitle(date, now)),
    center(`${money(total)} · ${entries.length} khoản`, 58, 36, 22, COLOR.main, { bold: true }),
    ...(list.length ? list.flatMap((e, i) => {
      const y = 104 + i * 70
      if (armed === i) {
        return [rect(X, y, W, 62, COLOR.warn, 18), center('Chạm lần nữa để xoá', y, 62, 20, COLOR.main, { bold: true }),
          tap('tap_item', X, y, W, 62, { remove: i })]
      }
      const [, minute, cat, amount] = e
      return [
        rect(X, y, W, 62, COLOR.row, 18),
        text(hhmm(minute), y, 62, 18, COLOR.dim, { x: X + 14, w: 56 }),
        image(`ic_c${cat}_s`, X + 72, y + 18, 26, 26),
        text(CATEGORIES[cat], y, 62, 19, COLOR.main, { x: X + 106, w: 100 }),
        text(fit(amount), y, 62, 20, cat === BILL_CATEGORY ? COLOR.amber : COLOR.main, { x: X + 200, w: W - 214, align: 'right', bold: true }),
        tap('tap_item', X, y, W, 62, { arm: i }),
      ]
    }) : [center('Không có khoản nào', 150, 40, 22, COLOR.dim)]),
    ...(canBack ? [button('Trước', X, Math.max(end, 220) + 6, 152, 60, { day: -1 })] : []),
    ...(canNext ? [button('Sau', X + 166, Math.max(end, 220) + 6, 152, 60, { day: 1 })] : []),
    ...(list.length ? [center('Chạm một khoản để xoá', Math.max(end, 220) + 76, 30, 18, COLOR.dim)] : []),
    spacer(Math.max(end, 220) + 150),
  ]
}

// ---- Page of snapping screens ----

function stack(screens) {
  const top = 225 - (screens.length * 18 - 10) / 2
  return screens.flatMap((ops, i) => [
    glow,
    ...ops,
    ...screens.map((_, n) => rect(376, top + n * 18, 8, 8, n === i ? COLOR.accent : COLOR.track, 4)),
  ].map((op) => ({ ...op, y: op.y + i * SCREEN_H })))
}

export const buildMain = (d) =>
  stack([buildHome(d), todayOps(d), weekOps(d), monthOps(d), budgetOps(d), trendOps(d), billsOps(d)])
