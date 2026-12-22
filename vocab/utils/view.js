// Pure functions that turn the state into draw operations for draw.js:
// { type: text | rect | image | tap | button, ...position, action? }
// Design size 390x450, corner radius 86.
import { DECKS, POS, deckById } from './decks.js'
import { INTERVALS, LIMITS, MAX_BOX, deckProgress, stats } from './srs.js'

export const COLOR = {
  main: 0xffffff, dim: 0x9a9aa2, accent: 0x2dd4bf, sky: 0x38bdf8, red: 0xff5a5f,
  row: 0x17171b, track: 0x2a2a30, ink: 0x032421, press: 0x4a4a52,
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
const button = (value, x, y, w, h, action, on, extra) => ({ type: 'button', x, y, w, h, text: value, action, on: !!on, ...extra })
const image = (src, x, y, w, h) => ({ type: 'image', src, x, y, w, h })
const tap = (src, x, y, w, h, action) => ({ type: 'tap', src, x, y, w, h, action })
const glow = image('glow', 0, 0, 390, 230)
const title = (value) => center(value, 22, 38, 25, COLOR.main, { bold: true })
const note = (value, y, h, color = COLOR.dim) => center(value, y, h, 19, color, { wrap: true })

const pad = (n) => (n < 10 ? `0${n}` : `${n}`)
export const timeText = (at) => `${pad(Math.floor(at / 60))}:${pad(at % 60)}`
const weekday = (key) => DAYS[new Date(`${key}T12:00:00`).getDay()]

// Long words get a smaller font so they stay on one line.
const wordSize = (word) => (word.length <= 9 ? 44 : word.length <= 13 ? 36 : word.length <= 16 ? 31 : 27)
const posLine = (card) => [POS[card.pos] || card.pos, card.hint].filter(Boolean).join(' · ')

function queueLine(s, now) {
  const { review, fresh } = stats(s, now)
  return review || fresh ? `còn ${review} ôn · ${fresh} mới` : 'xong hôm nay'
}

const KIND = { review: 'Ôn tập', new: 'Thẻ mới', extra: 'Ôn thêm' }

// ---- Study card: first screen of the page, and the whole swipe widget ----

// shown: { next: { key, kind } | null, card: card | null, revealed }
export function buildStudy(s, now, shown, isWidget) {
  const open = isWidget ? [tap('tap_full', 0, 0, 390, 450, { open: true })] : []
  const { next, card, revealed } = shown
  if (!next || !card) {
    const none = !s.cfg.decks.length
    // A card is due but its text is not here: the widget waits for the app to copy the decks.
    const notCopied = !none && next && isWidget
    return [
      glow,
      ...open,
      title(isWidget ? 'Từ vựng' : 'Học'),
      center(none ? 'Chưa bật bộ từ nào' : notCopied ? 'Mở app một lần' : 'Chưa có thẻ nào', 150, 40, 25, COLOR.main, { bold: true }),
      note(none ? 'Vuốt lên trong app, chọn bộ từ ở màn Bộ từ.' : notCopied ? 'Chạm để mở app, rồi quay lại đây là có từ.' : 'Tăng số thẻ mới mỗi ngày ở màn Cài đặt.', 200, 80),
    ]
  }
  const deck = deckById(card.deck)
  const head = [
    glow,
    ...open,
    center(isWidget ? 'Từ của lúc này' : KIND[next.kind], 24, 32, 21, COLOR.accent, { bold: true }),
  ]
  if (!revealed) {
    return [
      ...head,
      center(next.kind === 'extra' ? 'đã xong hôm nay' : queueLine(s, now), 56, 30, 19, COLOR.dim),
      rect(X, 98, W, 214, COLOR.row, 26),
      center(deck ? deck.name : '', 112, 28, 18, COLOR.dim, { x: 56, w: 278 }),
      center(card.word, 150, 66, wordSize(card.word), COLOR.main, { x: 50, w: 290, bold: true }),
      center(posLine(card), 222, 30, 20, COLOR.sky, { x: 50, w: 290 }),
      center(isWidget ? 'chạm thẻ để mở app' : 'chạm để xem nghĩa', 262, 30, 18, COLOR.dim, { x: 56, w: 278 }),
      ...(isWidget ? [] : [tap('tap_card', X, 98, W, 214, { reveal: true })]),
      button('Xem nghĩa', 75, 336, 240, 66, { reveal: true }, true),
    ]
  }
  const box = s.cards[card.key] ? s.cards[card.key][0] : 0
  const days = INTERVALS[Math.min(MAX_BOX, box + 1)]
  const plain = next.kind === 'extra' || days > 30
  return [
    ...head,
    center(card.word, 56, 44, Math.min(32, wordSize(card.word)), COLOR.main, { x: 50, w: 290, bold: true }),
    center(posLine(card), 100, 28, 19, COLOR.sky, { x: 50, w: 290 }),
    rect(X, 136, W, 200, COLOR.row, 26),
    center(card.meaning, 148, 64, 24, COLOR.main, { x: 54, w: 282, bold: true, wrap: true }),
    center(card.example, 218, 108, 20, COLOR.dim, { x: 54, w: 282, wrap: true }),
    button('Chưa nhớ', X, 348, 152, 66, { grade: false, key: card.key }),
    button(plain ? 'Nhớ' : `Nhớ · ${days} ngày`, 202, 348, 152, 66, { grade: true, key: card.key }, true, { size: 21 }),
  ]
}

// ---- Statistics ----

function tile(value, label, i) {
  const x = X + i * 109
  return [
    rect(x, 70, 100, 98, COLOR.row, 22),
    center(value, 78, 46, value.length > 3 ? 27 : 34, COLOR.main, { x, w: 100, bold: true }),
    center(label, 128, 28, 18, COLOR.dim, { x, w: 100 }),
  ]
}

function row(label, value, y, color = COLOR.main) {
  return [
    text(label, y, 32, 20, COLOR.dim, { w: 150 }),
    text(value, y, 32, 20, color, { x: X + 140, w: W - 140, align: 'right', bold: true }),
  ]
}

const CHART = { x: 52, col: 41, base: 388, bars: 70 }

function statsOps(s, now) {
  const st = stats(s, now)
  const max = Math.max(10, ...st.week.map((d) => d.right + d.wrong))
  const chart = st.week.flatMap((d, i) => {
    const x = CHART.x + i * CHART.col
    const total = d.right + d.wrong
    const h = total ? Math.max(6, Math.round((CHART.bars * total) / max)) : 3
    const bad = total ? Math.round((h * d.wrong) / total) : 0
    const cell = { x, w: CHART.col }
    return [
      rect(x + 9, CHART.base - h, 23, h, total ? COLOR.accent : COLOR.track, total ? 6 : 1),
      ...(bad ? [rect(x + 9, CHART.base - h, 23, Math.max(4, bad), COLOR.red, 6)] : []),
      center(weekday(d.day), CHART.base + 2, 26, 17, i === 6 ? COLOR.main : COLOR.dim, cell),
    ]
  })
  return [
    title('Thống kê'),
    ...tile(`${st.learned}`, 'đã học', 0),
    ...tile(`${st.mastered}`, 'thuộc', 1),
    ...tile(`${st.streak}`, 'ngày liền', 2),
    ...row('Hôm nay', `${st.done} lượt · còn ${st.review + st.fresh}`, 180),
    ...row('Đúng 7 ngày', st.accuracy === null ? 'chưa có' : `${st.accuracy}%`, 212,
      st.accuracy === null ? COLOR.dim : st.accuracy >= 80 ? COLOR.accent : COLOR.main),
    ...row('Kỷ lục chuỗi', `${st.best} ngày`, 244),
    ...chart,
  ]
}

// ---- Decks ----

function toggle(x, y, on) {
  return [rect(x, y, 56, 32, on ? COLOR.accent : COLOR.track, 16), rect(on ? x + 28 : x + 4, y + 4, 24, 24, on ? COLOR.ink : COLOR.dim, 12)]
}

function decksOps(s) {
  return [
    title('Bộ từ'),
    ...DECKS.flatMap((deck, i) => {
      const y = 66 + i * 76
      const p = deckProgress(s, deck)
      return [
        rect(X, y, W, 70, COLOR.row, 20),
        text(deck.name, y + 6, 32, 21, p.on ? COLOR.main : COLOR.dim, { x: 56, w: 214, bold: true }),
        text(`${p.learned}/${deck.count} đã học`, y + 36, 28, 18, COLOR.dim, { x: 56, w: 214 }),
        ...toggle(282, y + 19, p.on),
        tap('tap_row', X, y, W, 70, { deck: deck.id }),
      ]
    }),
    note('Bộ đang tắt thì thẻ tạm dừng, tiến độ vẫn giữ.', 372, 50),
  ]
}

// ---- Settings ----

export function remindState(s) {
  const { on, at } = s.cfg.remind
  if (!on) return { value: 'tắt', color: COLOR.dim }
  if (s.alarm === 'denied') return { value: 'chưa có quyền', color: COLOR.red }
  if (s.alarm === 'failed') return { value: 'lỗi đặt chuông', color: COLOR.red }
  return { value: timeText(at), color: COLOR.accent }
}

function stepper(label, value, y, key, canDown, canUp) {
  const side = (name, x, by, active) => (active ? [button(name, x, y, 68, 66, { step: { key, by } })] : [])
  return [
    ...side('-', 30, -1, canDown),
    center(label, y + 2, 28, 19, COLOR.dim, { x: 102, w: 186 }),
    center(value, y + 28, 36, 25, COLOR.main, { x: 102, w: 186, bold: true }),
    ...side('+', 292, 1, canUp),
  ]
}

function settingsOps(s) {
  const { perDay } = s.cfg
  const r = remindState(s)
  return [
    title('Cài đặt'),
    ...stepper('Thẻ mới mỗi ngày', perDay ? `${perDay} thẻ` : 'chỉ ôn', 70, 'perDay', perDay > LIMITS.perDay.min, perDay < LIMITS.perDay.max),
    rect(X, 158, W, 70, COLOR.row, 20),
    image('ic_bell', 54, 173, 40, 40),
    text('Nhắc hằng ngày', 162, 32, 21, COLOR.main, { x: 106, w: 230, bold: true }),
    text(r.value, 192, 28, 19, r.color, { x: 106, w: 230 }),
    tap('tap_row', X, 158, W, 70, { open: 'page/remind' }),
    note(`Nhớ: ôn lại sau ${INTERVALS.slice(1).join(', ')} ngày. Chưa nhớ: học lại ngay hôm nay.`, 246, 84),
    center(`${DECKS.reduce((n, d) => n + d.count, 0)} thẻ · ${DECKS.length} bộ · offline`, 344, 30, 18, COLOR.dim),
  ]
}

export function buildRemind(s) {
  const { on, at } = s.cfg.remind
  const r = remindState(s)
  const status = !on ? 'Mỗi ngày báo số thẻ cần ôn, kể cả khi app đang đóng.'
    : s.alarm === 'denied' ? 'Chưa có quyền chuông và thông báo. Tắt rồi bật lại để hỏi lại.'
      : s.alarm === 'failed' ? 'Đồng hồ chưa đặt được chuông. Thử mở lại app.'
        : `Sẽ nhắc lúc ${timeText(at)} nếu còn thẻ cần học.`
  return [
    glow,
    title('Nhắc hằng ngày'),
    button(on ? 'Đang bật' : 'Đang tắt', 75, 70, 240, 64, { remind: !on }, on),
    ...stepper('Giờ', pad(Math.floor(at / 60)), 150, 'hour', true, true),
    ...stepper('Phút', pad(at % 60), 228, 'minute', true, true),
    note(status, 310, 78, r.color === COLOR.red ? COLOR.red : COLOR.dim),
  ]
}

// ---- Page of snapping screens ----

// Puts screens under each other, with page dots on the right edge.
function stack(screens) {
  const top = 225 - screens.length * 9 + 5
  return screens.flatMap((ops, i) => [
    ...(ops[0] === glow ? [] : [glow]),
    ...ops,
    ...screens.map((_, n) => rect(376, top + n * 18, 8, 8, n === i ? COLOR.accent : COLOR.track, 4)),
  ].map((op) => ({ ...op, y: op.y + i * SCREEN_H })))
}

export const buildMain = (s, now, shown) =>
  stack([buildStudy(s, now, shown, false), statsOps(s, now), decksOps(s), settingsOps(s)])
