// Pure logic: categories, amounts, dates and the totals the screens show.
// An entry is [day of month, minute of day, category, amount in đồng], kept per month.

export const CATEGORIES = ['Ăn uống', 'Cà phê', 'Đi lại', 'Mua sắm', 'Hoá đơn', 'Giải trí', 'Khác']
export const BILL_CATEGORY = 4
export const MAX_AMOUNT = 100000000
export const KEEP_MONTHS = 13 // this month and the 12 before it
const K = 1000
const TR = 1000000

// Chips add their value to the amount being entered.
const DEFAULT_CHIPS = [20 * K, 30 * K, 50 * K, 100 * K, 200 * K, 500 * K]
const BIG_CHIPS = [100 * K, 200 * K, 500 * K, TR, 2 * TR, 5 * TR]
export const CHIPS = {
  cat: [DEFAULT_CHIPS, [20 * K, 25 * K, 30 * K, 40 * K, 50 * K, 100 * K], [10 * K, 20 * K, 50 * K, 100 * K, 200 * K, 500 * K],
    DEFAULT_CHIPS, BIG_CHIPS, DEFAULT_CHIPS, DEFAULT_CHIPS],
  bill: BIG_CHIPS,
  budget: [TR, 2 * TR, 3 * TR, 5 * TR, 10 * TR, 20 * TR],
}

// ---- Formatting ----

const group = (n) => `${Math.round(Math.abs(n))}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')

/** 1.250.000đ */
export const money = (n) => `${n < 0 ? '-' : ''}${group(n)}đ`

const decimal = (value, places) => {
  let text = value.toFixed(places)
  if (places) text = text.replace(/\.?0+$/, '')
  return text.replace('.', ',')
}

/** 45k, 1,25tr, 800đ */
export function short(n) {
  const sign = n < 0 ? '-' : ''
  const a = Math.abs(n)
  if (a < K) return `${sign}${Math.round(a)}đ`
  if (a < TR) {
    const k = a / K
    const places = k < 100 ? 1 : 0
    return `${sign}${decimal(Math.floor(k * 10 ** places) / 10 ** places, places)}k`
  }
  if (a >= 1000 * TR) return `${sign}${decimal(Math.floor(a / TR / 10) / 100, 2)}tỷ`
  const tr = a / TR
  const places = tr < 10 ? 2 : tr < 100 ? 1 : 0
  return `${sign}${decimal(Math.floor(tr * 10 ** places) / 10 ** places, places)}tr`
}

// ---- Amount entry ----

/** How much -/+ moves the amount from where it is now. */
export function step(amount, dir) {
  const at = dir < 0 ? amount - 1 : amount
  if (at < 100 * K) return 5 * K
  if (at < TR) return 10 * K
  if (at < 10 * TR) return 100 * K
  return 500 * K
}

export function stepAmount(amount, dir) {
  const by = step(amount, dir)
  // Snap to the step so 37k + 5k gives 40k.
  const next = dir < 0 ? Math.ceil(amount / by) * by - by : Math.floor(amount / by) * by + by
  return Math.max(0, Math.min(MAX_AMOUNT, next))
}

export const addChip = (amount, chip) => Math.min(MAX_AMOUNT, amount + chip)

// ---- Dates (watch local time) ----

const pad = (n) => (n < 10 ? `0${n}` : `${n}`)
export const monthKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
export const hhmm = (minute) => `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`
export const daysIn = (ym) => new Date(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0).getDate()

export function shiftMonth(ym, by) {
  const d = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5)) - 1 + by, 1)
  return monthKey(d)
}

export const monthName = (ym) => `Tháng ${Number(ym.slice(5))}`
export const monthShort = (ym) => `T${Number(ym.slice(5))}`

export function entryFor(cat, amount, now) {
  const d = new Date(now)
  return [d.getDate(), d.getHours() * 60 + d.getMinutes(), cat, amount]
}

const sameEntry = (a, b) => a.length === b.length && a.every((v, i) => v === b[i])

/** Index of the newest entry equal to `entry`, or -1. */
export function findEntry(entries, entry) {
  for (let i = entries.length - 1; i >= 0; i--) if (sameEntry(entries[i], entry)) return i
  return -1
}

// ---- Saved data, read defensively: nothing on the watch may crash the app ----

const isAmount = (n) => typeof n === 'number' && n > 0 && n <= MAX_AMOUNT && Math.floor(n) === n

export function parseEntries(text) {
  let list
  try {
    list = JSON.parse(text)
  } catch (e) {
    return []
  }
  if (!Array.isArray(list)) return []
  return list.filter((e) => Array.isArray(e) && e.length === 4 && e[0] >= 1 && e[0] <= 31 && e[1] >= 0 && e[1] < 1440 &&
    CATEGORIES[e[2]] !== undefined && isAmount(e[3]))
}

// ---- Totals ----

const sum = (entries) => entries.reduce((total, e) => total + e[3], 0)

/** [{ cat, total }] for every category, biggest first; empty ones keep their order at the end. */
export function byCategory(entries) {
  const totals = CATEGORIES.map((_, cat) => ({ cat, total: 0 }))
  entries.forEach((e) => { totals[e[2]].total += e[3] })
  return totals.sort((a, b) => b.total - a.total || a.cat - b.cat)
}

/**
 * Everything the screens show, from the saved months ({ 'YYYY-MM': entries }).
 * Weeks start on Monday.
 */
export function summarize(months, cfg, now) {
  const d = new Date(now)
  const ym = monthKey(d)
  const day = d.getDate()
  const of = (key) => months[key] || []
  const month = of(ym)
  const today = month.filter((e) => e[0] === day)
  const monday = new Date(d.getFullYear(), d.getMonth(), day - ((d.getDay() + 6) % 7))
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6)
  const week = monday.getMonth() === d.getMonth() ? month.filter((e) => e[0] >= monday.getDate() && e[0] <= day)
    : [...of(monthKey(monday)).filter((e) => e[0] >= monday.getDate()), ...month.filter((e) => e[0] <= day)]
  const monthTotal = sum(month)
  const daysLeft = daysIn(ym) - day + 1
  const budget = cfg.budget > 0 ? (() => {
    const left = cfg.budget - monthTotal
    // What may be spent each day from today on, counting what today already took.
    const perDay = Math.max(0, Math.floor((cfg.budget - (monthTotal - sum(today))) / daysLeft))
    return { amount: cfg.budget, spent: monthTotal, left, perDay, todayLeft: perDay - sum(today), daysLeft }
  })() : null
  const trend = Array.from({ length: 6 }, (_, i) => {
    const key = shiftMonth(ym, i - 5)
    return { ym: key, total: sum(of(key)) }
  })
  const last = cfg.last && cfg.last.m === ym && cfg.last.e[0] === day && findEntry(month, cfg.last.e) >= 0 ? cfg.last.e : null
  return {
    ym,
    day,
    today: { total: sum(today), count: today.length, list: today.slice().reverse() },
    week: { total: sum(week), cats: byCategory(week), from: monday, to: sunday, days: ((d.getDay() + 6) % 7) + 1 },
    month: { total: monthTotal, cats: byCategory(month) },
    budget,
    trend,
    last,
  }
}

export const dateText = (date) => `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`
