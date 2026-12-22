// History. Pure functions.
// days = { 'YYYY-MM-DD': [[end minute of the day or null, minutes, label], ...] }
// streak = { last: last day with a session, run: days in a row up to it, best }
// The streak is stored on its own so it can be longer than the kept history.
export const HISTORY_DAYS = 60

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

export function recordSession(s, end, minutes, label) {
  const day = dayKey(end)
  const d = new Date(end)
  const oldest = shiftDay(day, 1 - HISTORY_DAYS)
  const days = {}
  for (const key of Object.keys(s.days)) if (key >= oldest) days[key] = s.days[key]
  days[day] = [...(days[day] || []), [d.getHours() * 60 + d.getMinutes(), minutes, label]]

  let { streak } = s
  if (day > streak.last) {
    const run = streak.last === shiftDay(day, -1) ? streak.run + 1 : 1
    streak = { last: day, run, best: Math.max(run, streak.best) }
  }
  return { ...s, days, streak }
}

// Version 1 only kept the number of sessions of one day ('2026-1-5', no padding).
export function legacyHistory(day, count, minutes, label) {
  if (!(count > 0) || !/^\d+-\d+-\d+$/.test(day)) return {}
  const key = dayKey(toDate(day).getTime())
  return {
    days: { [key]: Array.from({ length: count }, () => [null, minutes, label]) },
    streak: { last: key, run: 1, best: 1 },
  }
}

// { day, sessions, count, minutes, labels: [{ label, count, minutes }] }, biggest label first.
export function dayStats(days, day) {
  const sessions = days[day] || []
  const labels = []
  for (const [, minutes, label] of sessions) {
    let entry = labels.find((l) => l.label === label)
    if (!entry) labels.push(entry = { label, count: 0, minutes: 0 })
    entry.count += 1
    entry.minutes += minutes
  }
  labels.sort((a, b) => b.minutes - a.minutes)
  return { day, sessions, count: sessions.length, minutes: labels.reduce((n, l) => n + l.minutes, 0), labels }
}

// The last `n` days ending with `today`, oldest first.
export const lastDays = (days, today, n) =>
  Array.from({ length: n }, (_, i) => dayStats(days, shiftDay(today, i + 1 - n)))

export function totals(list) {
  return {
    count: list.reduce((n, d) => n + d.count, 0),
    minutes: list.reduce((n, d) => n + d.minutes, 0),
  }
}

// Today without a session yet does not break the streak.
export const currentStreak = (streak, today) => (streak.last >= shiftDay(today, -1) ? streak.run : 0)
