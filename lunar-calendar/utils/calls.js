// "Gọi về nhà": a few people and how often to call them. Days are Julian day numbers
// of the watch's local date. Only records calls; it does not dial.

// Append only: saved people keep these positions.
export const WHO = [
  'Bố mẹ', 'Bố', 'Mẹ', 'Ông bà', 'Ông', 'Bà', 'Anh', 'Chị', 'Em', 'Vợ', 'Chồng', 'Con',
  'Bạn', 'Người yêu', 'Cô', 'Dì', 'Chú', 'Bác', 'Cậu', 'Thầy cô',
]
export const EVERY = [3, 7, 14, 30]
export const MAX_CALLS = 6
export const MAX_AGO = 30
export const CALL_WHEN = ['tắt', 'lúc tối', 'lúc sáng'] // the evening or morning hour of the reminders

const isDay = (value) => Number.isInteger(value) && value > 0

/** Saved people: [{ who, every, last, prev }]; last and prev are days or null. Bad entries are dropped. */
export function parseCalls(text) {
  try {
    const saved = JSON.parse(text)
    if (!saved || saved.v !== 1 || !Array.isArray(saved.people)) return []
    return saved.people.filter((p) => p && Number.isInteger(p.who) && p.who >= 0 && p.who < WHO.length
      && EVERY.indexOf(p.every) >= 0 && (p.last === null || isDay(p.last)))
      .map(({ who, every, last, prev }) => ({ who, every, last, prev: isDay(prev) ? prev : null }))
      .slice(0, MAX_CALLS)
  } catch (e) {
    return []
  }
}
export const callsText = (people) => JSON.stringify({ v: 1, people })

/**
 * How one person stands today. state: never (no call yet), ok, due (today is the day), late.
 * since: days since the last call, late: days past the target.
 */
export function callStatus({ every, last }, today) {
  if (last === null) return { state: 'never', since: -1, late: 0, due: today }
  const since = Math.max(0, today - last)
  const state = since > every ? 'late' : since === every ? 'due' : 'ok'
  return { state, since, late: Math.max(0, since - every), due: last + every }
}
export const needsCall = (person, today) => callStatus(person, today).state !== 'ok'

/** "Vừa gọi": today is the last call. A second tap the same day takes it back. */
export function recordCall(people, index, today) {
  return people.map((p, i) => {
    if (i !== index) return p
    if (p.last === today) return { ...p, last: p.prev, prev: null }
    return { ...p, last: today, prev: p.last }
  })
}

/** The people to call, most overdue first, never-called after them. */
export function dueCalls(people, today) {
  return people.map((person, index) => ({ person, index, ...callStatus(person, today) }))
    .filter(({ state }) => state !== 'ok')
    .sort((a, b) => (b.state === 'never' ? -1 : b.late) - (a.state === 'never' ? -1 : a.late))
}

/** Short words for a row: "3 ngày · mỗi 7", "9 ngày · quá 2". */
export function callLine(person, today) {
  const { state, since, late } = callStatus(person, today)
  if (state === 'never') return `chưa ghi · mỗi ${person.every}`
  const ago = since === 0 ? 'hôm nay' : since === 1 ? 'hôm qua' : `${since} ngày`
  if (state === 'late') return `${ago} · quá ${late}`
  if (state === 'due') return `${ago} · đến hạn`
  return `${ago} · mỗi ${person.every}`
}
