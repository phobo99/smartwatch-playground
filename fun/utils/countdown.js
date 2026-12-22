// Countdowns: built-in holidays (Tết from the lunar calendar) and custom dates.
import { lunarMonths } from './lunar.js'

export const MAX_COUNTDOWNS = 8
export const DAY = 86400000
export const HOUR = 3600000
export const BUILT_IN = { tet: 'Tết', xmas: 'Giáng sinh', newyear: 'Năm mới' }
export const NAMES = ['Chuyến đi', 'Sinh nhật', 'Kỷ niệm', 'Ra mắt sản phẩm', 'Thi', 'Nghỉ phép', 'Phỏng vấn', 'Đám cưới']
// Names that come back every year unless the user turns it off.
const YEARLY = ['Sinh nhật', 'Kỷ niệm', 'Đám cưới']
export const defaultYearly = (name) => YEARLY.includes(name)

const CAN = ['Canh', 'Tân', 'Nhâm', 'Quý', 'Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ']
const CHI = ['Thân', 'Dậu', 'Tuất', 'Hợi', 'Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi']
export const canChi = (year) => `${CAN[year % 10]} ${CHI[year % 12]}`

export const daysInMonth = (y, m) => new Date(y, m, 0).getDate()
const midnight = (y, m, d) => new Date(y, m - 1, d).getTime()
const startOfDay = (ms) => { const t = new Date(ms); return midnight(t.getFullYear(), t.getMonth() + 1, t.getDate()) }

// Julian day number to { y, m, d } in the Gregorian calendar.
function fromJulian(jd) {
  const a = jd + 32044
  const b = Math.floor((4 * a + 3) / 146097)
  const c = a - Math.floor((146097 * b) / 4)
  const d = Math.floor((4 * c + 3) / 1461)
  const e = c - Math.floor((1461 * d) / 4)
  const m = Math.floor((5 * e + 2) / 153)
  return {
    d: e - Math.floor((153 * m + 2) / 5) + 1,
    m: m + 3 - 12 * Math.floor(m / 10),
    y: 100 * b + d - 4800 + Math.floor(m / 10),
  }
}

const tetCache = {}
// Day 1 of lunar month 1 of the lunar year that starts in solar year y.
export function tetDate(y) {
  if (!tetCache[y]) {
    const first = lunarMonths(y).months.find((m) => m.month === 1 && !m.leap && m.year === y)
    tetCache[y] = fromJulian(first.start)
  }
  return tetCache[y]
}

// Same month and day, or the last day of the month (29/2 in other years).
const yearDay = (y, m, d) => midnight(y, m, Math.min(d, daysInMonth(y, m)))

// The next time the item happens, as local midnight; a day that is today counts.
export function targetOf(item, now) {
  const today = startOfDay(now)
  const year = new Date(now).getFullYear()
  const next = (at) => (at(year) >= today ? at(year) : at(year + 1))
  if (item.kind === 'tet') return next((y) => { const t = tetDate(y); return midnight(t.y, t.m, t.d) })
  if (item.kind === 'xmas') return next((y) => midnight(y, 12, 25))
  if (item.kind === 'newyear') return next((y) => midnight(y, 1, 1))
  if (item.yearly) return next((y) => yearDay(y, item.m, item.d))
  return midnight(item.y, item.m, item.d)
}

export function nameOf(item, now) {
  if (item.kind === 'tet') return `Tết ${canChi(new Date(targetOf(item, now)).getFullYear())}`
  return BUILT_IN[item.kind] || item.name
}

// { target, today, past, days, hours, minutes, seconds } for the time left.
export function timeLeft(item, now) {
  const target = targetOf(item, now)
  const today = target === startOfDay(now)
  const ms = Math.max(0, target - now)
  return {
    target,
    today,
    past: !today && target < now,
    ago: Math.floor((startOfDay(now) - target) / DAY),
    days: Math.floor(ms / DAY),
    hours: Math.floor((ms % DAY) / HOUR),
    minutes: Math.floor((ms % HOUR) / 60000),
    seconds: Math.floor((ms % 60000) / 1000),
  }
}

// Soonest first; days that are over go last, the most recent of them first.
export function sorted(items, now) {
  const rank = (item) => {
    const left = timeLeft(item, now)
    return left.past ? 1e15 - left.target : left.target
  }
  return items.map((item) => ({ item, rank: rank(item) })).sort((a, b) => a.rank - b.rank).map((x) => x.item)
}

export function nearest(items, now) {
  const first = sorted(items, now)[0]
  return first && !timeLeft(first, now).past ? first : null
}

export const missingBuiltIns = (items) => Object.keys(BUILT_IN).filter((kind) => !items.some((i) => i.kind === kind))
export const canAdd = (items) => items.length < MAX_COUNTDOWNS

export function addItem(items, item) {
  if (!canAdd(items)) return items
  const id = items.reduce((max, i) => Math.max(max, i.id), 0) + 1
  if (BUILT_IN[item.kind]) return missingBuiltIns(items).includes(item.kind) ? [...items, { id, kind: item.kind }] : items
  return [...items, { id, kind: 'custom', name: item.name, y: item.y, m: item.m, d: item.d, yearly: !!item.yearly }]
}

export const removeItem = (items, id) => items.filter((i) => i.id !== id)

export const defaultItems = () => [{ id: 1, kind: 'tet' }, { id: 2, kind: 'xmas' }, { id: 3, kind: 'newyear' }]

// A date being picked: { name, y, m, d, yearly }. Keeps the day valid for the month.
export const DATE_LIMITS = { years: 10 }
export function stepDate(draft, key, by, now) {
  const year = new Date(now).getFullYear()
  const next = { ...draft }
  if (key === 'y') next.y = Math.min(year + DATE_LIMITS.years, Math.max(year, draft.y + by))
  if (key === 'm') next.m = ((draft.m - 1 + by + 12) % 12) + 1
  if (key === 'd') next.d = ((draft.d - 1 + by + daysInMonth(draft.y, draft.m)) % daysInMonth(draft.y, draft.m)) + 1
  next.d = Math.min(next.d, daysInMonth(next.y, next.m))
  return next
}

export function newDraft(name, now) {
  const t = new Date(now + 7 * DAY)
  return { name, y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate(), yearly: defaultYearly(name) }
}

// Data saved by any version; anything broken is dropped.
export function parseItems(value) {
  if (!Array.isArray(value)) return defaultItems()
  const ok = (i) => i && Number.isInteger(i.id) && (BUILT_IN[i.kind] ||
    (i.kind === 'custom' && typeof i.name === 'string' && [i.y, i.m, i.d].every(Number.isInteger) && i.m >= 1 && i.m <= 12 && i.d >= 1 && i.d <= 31))
  const seen = {}
  return value.filter((i) => {
    if (!ok(i) || seen[i.id] || (BUILT_IN[i.kind] && seen[i.kind])) return false
    seen[i.id] = seen[i.kind] = true
    return true
  }).slice(0, MAX_COUNTDOWNS)
}
