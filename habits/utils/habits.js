// Built-in habits, the saved state and the pure actions on it. No @zos imports.
//
// State (key KEY, version 1):
//   active:   [{ id, target? }]        up to MAX_ACTIVE, in the order they were added
//   log:      { 'YYYY-MM-DD': { id: 1 | [value, target] } }   check habits store 1, counts [value, target]
//   from:     first day kept in log (HISTORY_DAYS back from today)
//   carry:    { id: length of the done run that ended the day before `from` }
//   best:     { id: longest run found in days already dropped from log }
//   reminder: { on, hour, minute }
//   book:     { goal: books a year, pages: pages per book, done: { year: books }, read: { year: pages } }

export const KEY = 'habits.v1'
export const MAX_ACTIVE = 5
export const HISTORY_DAYS = 120
export const MAX_VALUE = 9999

// unit/target/step/max only for habits that count something.
export const CATALOG = [
  { id: 'read', name: 'Đọc sách', icon: 'book', unit: 'trang', target: 20, step: 5, max: 300 },
  { id: 'exercise', name: 'Tập thể dục', short: 'Thể dục', icon: 'dumbbell' },
  { id: 'english', name: 'Học tiếng Anh', short: 'Tiếng Anh', icon: 'english' },
  { id: 'meditate', name: 'Thiền', icon: 'lotus' },
  { id: 'walk', name: 'Đi bộ', icon: 'walk' },
  { id: 'water', name: 'Uống nước', icon: 'drop', unit: 'cốc', target: 8, step: 1, max: 20 },
  { id: 'pushup', name: 'Chống đẩy', icon: 'bolt', unit: 'cái', target: 30, step: 10, max: 300 },
  { id: 'nosocial', name: 'Không mạng xã hội', short: 'Không MXH', icon: 'nophone' },
  { id: 'sleep', name: 'Ngủ trước 23h', short: 'Ngủ sớm', icon: 'moon' },
  { id: 'wake', name: 'Dậy sớm', icon: 'sun' },
  { id: 'journal', name: 'Viết nhật ký', short: 'Nhật ký', icon: 'pen' },
  { id: 'vitamin', name: 'Uống vitamin', short: 'Vitamin', icon: 'pill' },
]

export const BOOK = { goal: { min: 1, max: 100, step: 1 }, pages: { min: 50, max: 1000, step: 50 } }
export const REMINDER = { hour: { min: 0, max: 23, step: 1 }, minute: { min: 0, max: 55, step: 5 } }

export const habitOf = (id) => CATALOG.find((h) => h.id === id)
export const isCount = (h) => !!(h && h.unit)
export const shortName = (h) => h.short || h.name

const int = (v, min, max, fallback) => (Number.isInteger(v) && v >= min && v <= max ? v : fallback)
const clamp = (v, min, max) => Math.min(max, Math.max(min, v))

// ---- Days: 'YYYY-MM-DD' in local time ----

const pad = (n) => (n < 10 ? `0${n}` : `${n}`)
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const dateOf = (day) => new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8)), 12)
export const dayKey = (ms) => keyOf(new Date(ms))
export function shiftDay(day, n) {
  const d = dateOf(day)
  d.setDate(d.getDate() + n)
  return keyOf(d)
}
export const weekday = (day) => dateOf(day).getDay() // 0 = Sunday
export const isDay = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && keyOf(dateOf(v)) === v
export const daysBetween = (a, b) => Math.round((dateOf(b) - dateOf(a)) / 86400000)

// ---- Entries ----

export const valueOf = (entry) => (Array.isArray(entry) ? entry[0] : entry === 1 ? 1 : 0)
export const isDone = (entry) => (Array.isArray(entry) ? entry[0] >= entry[1] : entry === 1)
export const ratioOf = (entry) => (Array.isArray(entry) ? Math.min(1, entry[0] / entry[1]) : entry === 1 ? 1 : 0)
export const entryOf = (s, day, id) => (s.log[day] ? s.log[day][id] : undefined)
export const activeOf = (s, id) => s.active.find((a) => a.id === id)

function cleanEntry(h, e) {
  if (isCount(h)) {
    return Array.isArray(e) && e.length === 2 && int(e[0], 1, MAX_VALUE, 0) && int(e[1], 1, MAX_VALUE, 0) ? [e[0], e[1]] : undefined
  }
  return e === 1 ? 1 : undefined
}

const targetOf = (h, t) => (isCount(h) ? clamp(Number.isFinite(Number(t)) && t !== null && t !== '' ? Math.round(Number(t)) : h.target, h.step, h.max) : undefined)

export function initialState(now) {
  return {
    v: 1, active: [], log: {}, from: shiftDay(dayKey(now), 1 - HISTORY_DAYS), carry: {}, best: {},
    reminder: { on: false, hour: 20, minute: 0 },
    book: { goal: 12, pages: 250, done: {}, read: {} },
  }
}

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v)

function cleanCounts(raw, max) {
  const out = {}
  if (isObject(raw)) Object.keys(raw).forEach((k) => { if (/^\d{4}$/.test(k) && int(raw[k], 0, max, 0)) out[k] = raw[k] })
  return out
}

function cleanRuns(raw) {
  const out = {}
  if (isObject(raw)) CATALOG.forEach(({ id }) => { if (int(raw[id], 1, 100000, 0)) out[id] = raw[id] })
  return out
}

// Never throws: bad or unknown data falls back to defaults, piece by piece.
export function parseState(text, now) {
  const s = initialState(now)
  let raw = null
  try {
    raw = JSON.parse(text)
  } catch (e) {
    return s
  }
  if (!isObject(raw)) return s
  if (Array.isArray(raw.active)) {
    raw.active.forEach((a) => {
      const h = isObject(a) && habitOf(a.id)
      if (!h || activeOf(s, h.id) || s.active.length >= MAX_ACTIVE) return
      s.active.push(isCount(h) ? { id: h.id, target: targetOf(h, a.target) } : { id: h.id })
    })
  }
  if (isObject(raw.log)) {
    Object.keys(raw.log).forEach((day) => {
      if (!isDay(day) || !isObject(raw.log[day])) return
      const out = {}
      CATALOG.forEach((h) => {
        const e = cleanEntry(h, raw.log[day][h.id])
        if (e !== undefined) out[h.id] = e
      })
      if (Object.keys(out).length) s.log[day] = out
    })
  }
  if (isDay(raw.from) && raw.from <= dayKey(now)) s.from = raw.from
  s.carry = cleanRuns(raw.carry)
  s.best = cleanRuns(raw.best)
  const r = isObject(raw.reminder) ? raw.reminder : {}
  s.reminder = {
    on: r.on === true,
    hour: int(r.hour, 0, 23, s.reminder.hour),
    minute: int(r.minute, 0, 59, s.reminder.minute),
  }
  const b = isObject(raw.book) ? raw.book : {}
  s.book = {
    goal: int(b.goal, BOOK.goal.min, BOOK.goal.max, s.book.goal),
    pages: int(b.pages, BOOK.pages.min, BOOK.pages.max, s.book.pages),
    done: cleanCounts(b.done, 1000),
    read: cleanCounts(b.read, 10000000),
  }
  return s
}

// Drops days older than HISTORY_DAYS. Their runs go into carry/best so streaks survive.
export function settle(s, now) {
  const from = shiftDay(dayKey(now), 1 - HISTORY_DAYS)
  const old = Object.keys(s.log).filter((day) => day < from)
  if (s.from >= from && !old.length) return s
  const log = { ...s.log }
  const carry = { ...s.carry }
  const best = { ...s.best }
  const last = old.length ? old.sort()[old.length - 1] : ''
  for (let day = s.from < from ? s.from : from; day < from; day = shiftDay(day, 1)) {
    if (day > last) { // nothing logged from here on: every run is broken
      Object.keys(carry).forEach((id) => { delete carry[id] })
      break
    }
    CATALOG.forEach(({ id }) => {
      if (isDone(entryOf(s, day, id))) {
        carry[id] = (carry[id] || 0) + 1
        best[id] = Math.max(best[id] || 0, carry[id])
      } else delete carry[id]
    })
  }
  // Entries from before the old start (bad clock) only count as history.
  old.forEach((day) => { delete log[day] })
  return { ...s, log, carry, best, from }
}

// ---- Actions: (state, now, arg) => new state ----

function setEntry(s, day, id, entry) {
  const log = { ...s.log }
  const today = { ...(log[day] || {}) }
  const before = today[id]
  if (entry === undefined) delete today[id]
  else today[id] = entry
  if (Object.keys(today).length) log[day] = today
  else delete log[day]
  let { book } = s
  const delta = valueOf(entry) - valueOf(before)
  if (id === 'read' && delta) {
    const year = day.slice(0, 4)
    book = { ...book, read: { ...book.read, [year]: Math.max(0, (book.read[year] || 0) + delta) } }
  }
  return { ...s, log, book }
}

const countEntry = (value, target) => (value > 0 ? [Math.min(MAX_VALUE, value), target] : undefined)

// One tap on a tile of today: ticks a check, adds one step to a count.
export function tap(s, now, id) {
  const a = activeOf(s, id)
  if (!a) return s
  const h = habitOf(id)
  const day = dayKey(now)
  const e = entryOf(s, day, id)
  if (!isCount(h)) return setEntry(s, day, id, e === 1 ? undefined : 1)
  return setEntry(s, day, id, countEntry(valueOf(e) + h.step, a.target))
}

// From the detail page: today or yesterday only.
export function setValue(s, now, { id, day, value }) {
  const a = activeOf(s, id)
  const today = dayKey(now)
  if (!a || (day !== today && day !== shiftDay(today, -1))) return s
  const h = habitOf(id)
  if (!isCount(h)) return setEntry(s, day, id, value ? 1 : undefined)
  const e = entryOf(s, day, id)
  return setEntry(s, day, id, countEntry(Math.max(0, Math.round(value)), Array.isArray(e) ? e[1] : a.target))
}

// A new target counts from today on; earlier days keep the one they had.
export function setTarget(s, now, { id, target }) {
  const h = habitOf(id)
  if (!activeOf(s, id) || !isCount(h)) return s
  const t = targetOf(h, target)
  const next = { ...s, active: s.active.map((a) => (a.id === id ? { id, target: t } : a)) }
  const day = dayKey(now)
  const e = entryOf(s, day, id)
  return Array.isArray(e) ? setEntry(next, day, id, [e[0], t]) : next
}

// Adds or removes a habit. A removed habit keeps its history for when it comes back.
export function toggleHabit(s, now, id) {
  const h = habitOf(id)
  if (!h) return s
  if (activeOf(s, id)) return { ...s, active: s.active.filter((a) => a.id !== id) }
  if (s.active.length >= MAX_ACTIVE) return s
  return { ...s, active: [...s.active, isCount(h) ? { id, target: h.target } : { id }] }
}

export function setReminder(s, now, patch) {
  const r = { ...s.reminder }
  if (typeof patch.on === 'boolean') r.on = patch.on
  if (patch.hour !== undefined) r.hour = (patch.hour + 24) % 24
  if (patch.minute !== undefined) r.minute = (patch.minute + 60) % 60
  return { ...s, reminder: r }
}

// patch: { goal } | { pages } | { finished: +1 | -1 } (books finished this year)
export function setBook(s, now, patch) {
  const b = { ...s.book }
  if (patch.goal !== undefined) b.goal = clamp(patch.goal, BOOK.goal.min, BOOK.goal.max)
  if (patch.pages !== undefined) b.pages = clamp(patch.pages, BOOK.pages.min, BOOK.pages.max)
  if (patch.finished) {
    const year = dayKey(now).slice(0, 4)
    b.done = { ...b.done, [year]: clamp((b.done[year] || 0) + patch.finished, 0, 1000) }
  }
  return { ...s, book: b }
}

// ---- Statistics ----

// Current run (today may still be open) and the longest ever.
export function streaks(s, id, today) {
  let run = s.carry[id] || 0
  let best = Math.max(s.best[id] || 0, run)
  let beforeToday = 0
  for (let day = s.from; day <= today; day = shiftDay(day, 1)) {
    if (day === today) beforeToday = run
    run = isDone(entryOf(s, day, id)) ? run + 1 : 0
    best = Math.max(best, run)
  }
  return { current: run || beforeToday, best }
}

export const todayList = (s, today) => s.active.map((a) => {
  const habit = habitOf(a.id)
  const entry = entryOf(s, today, a.id)
  return { habit, target: a.target, entry, value: valueOf(entry), done: isDone(entry) }
})

export const doneCount = (list) => list.filter((h) => h.done).length

// Last 7 days, oldest first.
export function weekGrid(s, today) {
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(today, i - 6))
  const rows = s.active.map((a) => ({
    habit: habitOf(a.id),
    cells: days.map((day) => ({ day, ratio: ratioOf(entryOf(s, day, a.id)), done: isDone(entryOf(s, day, a.id)) })),
  }))
  const total = rows.length * 7
  const done = rows.reduce((n, r) => n + r.cells.filter((c) => c.done).length, 0)
  return { days, rows, done, total }
}

// Five weeks starting on Monday; the current week is the last row.
export function heatMap(s, id, today) {
  const monday = shiftDay(today, -((weekday(today) + 6) % 7))
  return Array.from({ length: 35 }, (_, i) => {
    const day = shiftDay(monday, i - 28)
    const e = entryOf(s, day, id)
    return { day, ratio: ratioOf(e), done: isDone(e), future: day > today, today: day === today }
  })
}

// This month so far. Today only counts once it is done.
export function monthRate(s, id, today) {
  const first = `${today.slice(0, 8)}01`
  let days = 0
  let done = 0
  for (let day = first; day <= today; day = shiftDay(day, 1)) {
    const ok = isDone(entryOf(s, day, id))
    if (ok) done++
    if (ok || day < today) days++
  }
  return { done, days, percent: days ? Math.round((100 * done) / days) : 0 }
}

export function bookSummary(s, now) {
  const today = dayKey(now)
  const year = today.slice(0, 4)
  const { goal, pages } = s.book
  const read = s.book.read[year] || 0
  const finished = s.book.done[year] || 0
  const dayOfYear = daysBetween(`${year}-01-01`, today) + 1
  const daysLeft = daysBetween(today, `${Number(year) + 1}-01-01`)
  const yearDays = dayOfYear + daysLeft - 1
  const average = read / dayOfYear
  return {
    year, goal, pages, read, finished,
    average,
    needed: Math.ceil(Math.max(0, goal * pages - read) / daysLeft),
    forecast: Math.round((average * yearDays) / pages),
    todayPages: valueOf(entryOf(s, today, 'read')),
    reading: !!activeOf(s, 'read'),
  }
}
