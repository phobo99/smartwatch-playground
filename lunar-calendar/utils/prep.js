// Checklists of things to prepare, and the ticks of each occurrence. Pure and light:
// app-service/remind.js uses it too. No free text on the watch, so items come from PREP.

// Append only: saved lists keep these positions.
export const PREP = [
  'Mua hoa', 'Mua hoa quả', 'Thắp hương', 'Mua hương nến', 'Mua vàng mã', 'Lau bàn thờ',
  'Thay nước bàn thờ', 'Làm mâm cúng', 'Nấu cỗ', 'Mua xôi gà', 'Mua trà rượu', 'Mua bánh kẹo',
  'Mua trầu cau', 'Ăn chay', 'Đi chùa', 'Đi viếng mộ', 'Mời họ hàng', 'Hóa vàng',
  'Mua quà', 'Mua bánh kem', 'Gọi điện chúc', 'Đặt bàn', 'Dọn nhà',
]
export const MAX_ITEMS = 8
const MOON_DAYS = [0, 1, 2] // mùng 1 and rằm
// By event type (events.js TYPES): giỗ, sinh nhật, kỷ niệm, ngày cúng, việc nhà.
const BY_TYPE = [[0, 1, 2, 8, 16], [18, 19, 20], [0, 18], [0, 1, 2, 7], []]

/** A clean list of item positions, or null when it is not one. */
export function cleanItems(value) {
  if (!Array.isArray(value)) return null
  const items = value.filter((i, n) => Number.isInteger(i) && i >= 0 && i < PREP.length && value.indexOf(i) === n)
  return items.length === value.length && items.length <= MAX_ITEMS ? items : null
}

/** The lists of mùng 1 and rằm: { first, full }. Nothing saved means the default items. */
export function parsePrep(text) {
  let saved = null
  try {
    saved = JSON.parse(text)
  } catch (e) {
    // Nothing saved yet.
  }
  // An empty list is a choice too: [] is kept.
  const pick = (key) => (saved && saved.v === 1 && cleanItems(saved[key])) || [...MOON_DAYS]
  return { first: pick('first'), full: pick('full') }
}
export const prepText = ({ first, full }) => JSON.stringify({ v: 1, first, full })

/** The items of an own event: its own list, or the default of its type. */
export const eventItems = (event) => cleanItems(event.items) || [...(BY_TYPE[event.type] || [])]

/** Turns one item on or off; a list holds at most MAX_ITEMS, kept in PREP order. */
export function toggleItem(items, item) {
  if (items.indexOf(item) >= 0) return items.filter((i) => i !== item)
  if (items.length >= MAX_ITEMS) return items
  return [...items, item].sort((a, b) => a - b)
}

// Ticks: { "<jd>:<list>": [items] }. Each occurrence has its own key, so ticks start empty every time.
export const listKey = (jd, id) => `${jd}:${id}`
export const mineId = ({ type, who }) => `m${type}.${who}`

export function parseTicks(text) {
  try {
    const saved = JSON.parse(text)
    if (!saved || saved.v !== 1 || typeof saved.ticks !== 'object' || !saved.ticks) return {}
    const ticks = {}
    for (const key of Object.keys(saved.ticks)) {
      const items = cleanItems(saved.ticks[key])
      if (items && items.length && /^\d+:/.test(key)) ticks[key] = items
    }
    return ticks
  } catch (e) {
    return {}
  }
}
export const ticksText = (ticks) => JSON.stringify({ v: 1, ticks })

/** Ticks or unticks an item. Occurrences before today are dropped, so the store stays small. */
export function toggleTick(ticks, key, item, today) {
  const next = {}
  for (const k of Object.keys(ticks)) if (parseInt(k, 10) >= today) next[k] = ticks[k]
  const items = next[key] || []
  const changed = items.indexOf(item) >= 0 ? items.filter((i) => i !== item) : [...items, item]
  if (changed.length) next[key] = changed
  else delete next[key]
  return next
}

export const unticked = (list, ticks) => list.items.filter((i) => (ticks[list.key] || []).indexOf(i) < 0)

/**
 * The words of one reminder. note: { head, parts: [{ name, key?, items? }], calls, tail }.
 * Worked out again when it fires, so items ticked in the meantime are left out.
 */
export function reminderText({ head, parts, calls, tail }, ticks) {
  const names = parts.map((part) => {
    const left = part.key ? unticked(part, ticks).map((i) => PREP[i]) : []
    return left.length ? `${part.name} (${left.join(', ')})` : part.name
  })
  const sentences = [names.length ? `${head}: ${names.join(', ')}` : '', calls || ''].filter(Boolean)
  return sentences.join('. ') + (tail ? '. Mở app Lịch Âm để đặt lịch nhắc tiếp.' : '')
}
