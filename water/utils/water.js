// The state and everything done to it. Pure functions, no @zos imports.
// state = {
//   v: 1,
//   cfg: { goal, glass, remind, every, from, to },   // ml, ml, bool, minutes, minute of day x2
//   since,                                            // when the reminder settings last changed (ms)
//   days: { 'YYYY-MM-DD': { goal, logs: [[minute of day, ml], ...] } },   // logs oldest first
//   carry: { before, run },   // days in a row reaching the goal just before the day `before`
// }
// `carry` lets a streak be longer than the kept history.
export const MIN = 60000
export const HISTORY_DAYS = 60
export const SIZES = [150, 250, 350, 500]
export const INTERVALS = [60, 90, 120]
export const MAX_ALARMS = 10 // reminders planned ahead; the service adds one each time one rings
export const MAX_LOGS = 40 // per day
export const LIMITS = {
  goal: { min: 1000, max: 5000, step: 250 },
  from: { min: 5 * 60, max: 12 * 60, step: 30 },
  to: { min: 16 * 60, max: 24 * 60, step: 30 },
}
export const DEFAULTS = { goal: 2000, glass: 250, remind: false, every: 90, from: 8 * 60, to: 22 * 60 }

const pad = (n) => (n < 10 ? `0${n}` : `${n}`)

export function dayKey(ms) {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const toDate = (key) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

// Calendar days, so a clock change does not shift the result.
export function shiftDay(key, by) {
  const d = toDate(key)
  return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + by).getTime())
}

export const weekday = (key) => toDate(key).getDay()

// Local time of a minute of a day; minute may go past 1440.
const at = (key, minute) => {
  const d = toDate(key)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, minute).getTime()
}
const minuteOf = (ms) => {
  const d = new Date(ms)
  return d.getHours() * 60 + d.getMinutes()
}

export function durationText(minutes) {
  if (minutes < 60) return `${minutes} phút`
  const rest = minutes % 60
  return `${Math.floor(minutes / 60)} giờ${rest ? ` ${rest} phút` : ''}`
}

export const initialState = (now) => ({
  v: 1, cfg: { ...DEFAULTS }, since: now, days: {}, carry: { before: shiftDay(dayKey(now), 1 - HISTORY_DAYS), run: 0 },
})

// ---- Reading what was saved: never trust it ----

const isKey = (k) => typeof k === 'string' && /^\d{4}-\d\d-\d\d$/.test(k)
const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max
const inRange = (v, { min, max, step }) => isInt(v, min, max) && (v - min) % step === 0

// Invalid values fall back to `base`.
function cleanCfg(cfg, base = DEFAULTS) {
  const c = cfg && typeof cfg === 'object' ? cfg : {}
  return {
    goal: inRange(c.goal, LIMITS.goal) ? c.goal : base.goal,
    glass: SIZES.includes(c.glass) ? c.glass : base.glass,
    remind: typeof c.remind === 'boolean' ? c.remind : base.remind,
    every: INTERVALS.includes(c.every) ? c.every : base.every,
    from: inRange(c.from, LIMITS.from) ? c.from : base.from,
    to: inRange(c.to, LIMITS.to) ? c.to : base.to,
  }
}

function cleanDays(days, goal) {
  const out = {}
  if (!days || typeof days !== 'object') return out
  for (const key of Object.keys(days)) {
    const d = days[key]
    if (!isKey(key) || !d || !Array.isArray(d.logs)) continue
    const logs = d.logs.filter((l) => Array.isArray(l) && isInt(l[0], 0, 1439) && isInt(l[1], 1, 5000))
      .map(([m, ml]) => [m, ml]).sort((a, b) => a[0] - b[0]).slice(-MAX_LOGS)
    if (logs.length) out[key] = { goal: inRange(d.goal, LIMITS.goal) ? d.goal : goal, logs }
  }
  return out
}

export function parseState(text, now) {
  let raw
  try {
    raw = JSON.parse(text)
  } catch (e) {
    raw = null
  }
  const fresh = initialState(now)
  if (!raw || typeof raw !== 'object' || raw.v !== 1) return fresh
  const cfg = cleanCfg(raw.cfg)
  const c = raw.carry
  return prune({
    v: 1,
    cfg,
    since: isInt(raw.since, 0, 1e14) ? raw.since : now,
    days: cleanDays(raw.days, cfg.goal),
    carry: c && isKey(c.before) && isInt(c.run, 0, 1e6) ? { before: c.before, run: c.run } : fresh.carry,
  }, now)
}

// ---- History ----

export const total = (day) => (day ? day.logs.reduce((n, l) => n + l[1], 0) : 0)
const reached = (day) => !!day && total(day) >= day.goal

// Today and the day's goal, also for a day without any glass.
export function dayInfo(s, key) {
  const day = s.days[key]
  const goal = day ? day.goal : s.cfg.goal
  const ml = total(day)
  return { key, goal, ml, count: day ? day.logs.length : 0, logs: day ? day.logs : [], reached: ml >= goal }
}

// Drops days older than the history and moves them into `carry`.
export function prune(s, now) {
  const oldest = shiftDay(dayKey(now), 1 - HISTORY_DAYS)
  if (s.carry.before >= oldest) return s
  let { run } = s.carry
  for (let d = s.carry.before; d < oldest; d = shiftDay(d, 1)) run = reached(s.days[d]) ? run + 1 : 0
  const days = {}
  for (const key of Object.keys(s.days)) if (key >= oldest) days[key] = s.days[key]
  return { ...s, days, carry: { before: oldest, run } }
}

// Days in a row reaching the goal. Today not reached yet does not break it.
export function streak(s, now) {
  const today = dayKey(now)
  let d = reached(s.days[today]) ? today : shiftDay(today, -1)
  let n = 0
  while (d >= s.carry.before && reached(s.days[d])) {
    n += 1
    d = shiftDay(d, -1)
  }
  return d < s.carry.before ? n + s.carry.run : n
}

// The last `n` days ending today, oldest first.
export const lastDays = (s, now, n) => Array.from({ length: n }, (_, i) => dayInfo(s, shiftDay(dayKey(now), i + 1 - n)))

// Time of the latest glass, or 0.
export function lastLog(s) {
  const keys = Object.keys(s.days).sort()
  const key = keys[keys.length - 1]
  if (!key) return 0
  const logs = s.days[key].logs
  return at(key, logs[logs.length - 1][0])
}

// ---- Actions: (state, now, arg) => new state ----

export function addGlass(s, now, ml) {
  const st = prune(s, now)
  const key = dayKey(now)
  const day = st.days[key] || { goal: st.cfg.goal, logs: [] }
  if (day.logs.length >= MAX_LOGS) return st
  const logs = [...day.logs, [minuteOf(now), ml || st.cfg.glass]].sort((a, b) => a[0] - b[0])
  return { ...st, days: { ...st.days, [key]: { ...day, logs } } }
}

// Removes the latest glass of today.
export function undo(s, now) {
  const key = dayKey(now)
  const day = s.days[key]
  if (!day) return s
  const days = { ...s.days, [key]: { ...day, logs: day.logs.slice(0, -1) } }
  if (!days[key].logs.length) delete days[key]
  return { ...s, days }
}

const REMIND_KEYS = ['remind', 'every', 'from', 'to']

export function setConfig(s, now, patch) {
  const cfg = cleanCfg({ ...s.cfg, ...patch }, s.cfg)
  const next = { ...s, cfg }
  // Today's goal follows the setting; past days keep theirs.
  const key = dayKey(now)
  if (cfg.goal !== s.cfg.goal && s.days[key]) next.days = { ...s.days, [key]: { ...s.days[key], goal: cfg.goal } }
  if (REMIND_KEYS.some((k) => cfg[k] !== s.cfg[k])) next.since = now
  return next
}

export function stepConfig(s, now, { key, by }) {
  const { min, max, step } = LIMITS[key]
  return setConfig(s, now, { [key]: Math.min(max, Math.max(min, s.cfg[key] + by * step)) })
}

// ---- Reminders ----

// Moves a moment to the first one inside waking hours: before them it becomes
// `from + every` (nothing could be drunk while asleep), after them the next morning's.
function intoWindow(t, cfg) {
  const key = dayKey(t)
  const m = minuteOf(t)
  if (m < cfg.from) return at(key, cfg.from + cfg.every)
  if (m > cfg.to) return at(shiftDay(key, 1), cfg.from + cfg.every)
  return t
}

// Times (ms) of the next reminders: every `every` minutes after the latest glass, only in
// waking hours, none left today once the goal is reached. At most MAX_ALARMS.
export function planReminders(s, now) {
  const { cfg } = s
  if (!cfg.remind) return []
  const step = cfg.every * MIN
  const today = dayKey(now)
  const done = dayInfo(s, today).reached
  // Anything before yesterday cannot change today's reminders: they restart each morning.
  let t = intoWindow(Math.max(lastLog(s), s.since, at(shiftDay(today, -1), 0)) + step, cfg)
  const out = []
  for (let guard = 0; out.length < MAX_ALARMS && guard < 200; guard++) {
    if (t > now && done && dayKey(t) === today) t = at(shiftDay(today, 1), cfg.from + cfg.every)
    else {
      if (t > now) out.push(t)
      t = intoWindow(t + step, cfg)
    }
  }
  return out
}

// What a reminder ringing now says, or null when it should stay quiet.
export function reminderFor(s, now) {
  const { cfg } = s
  const today = dayInfo(s, dayKey(now))
  const m = minuteOf(now)
  // A minute of slack: alarms may ring a little late.
  if (!cfg.remind || today.reached || m < cfg.from || m > cfg.to + 1) return null
  if (now - Math.max(lastLog(s), s.since) < (cfg.every - 1) * MIN) return null
  const content = today.count
    ? `Đã ${durationText(Math.floor((now - lastLog(s)) / MIN))} chưa uống. Hôm nay ${today.ml}/${today.goal} ml.`
    : `Hôm nay chưa uống cốc nào. Mục tiêu ${today.goal} ml.`
  return { title: `Uống ${cfg.glass} ml nước nhé`, content }
}
