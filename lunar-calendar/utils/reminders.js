// Works out which reminders to schedule. Pure: alarms.js talks to the watch.
import { fromJulianDay, lunarMonthAt, lunarMonthName, nextLunarMonth } from './calendar.js'
import { callStatus, WHO } from './calls.js'
import { nextLunar, mineName, upcoming } from './events.js'
import { eventItems, listKey, mineId, reminderText } from './prep.js'

export const MAX_ALARMS = 20
export const CATEGORIES = ['first', 'full', 'holiday', 'mine']
export const WHEN = ['tắt', 'tối hôm trước', 'sáng hôm đó', 'tối trước + sáng'] // bit 1 evening, bit 2 morning
export const EVENING_HOURS = [18, 19, 20, 21, 22]
export const MORNING_HOURS = [5, 6, 7, 8, 9]
const DEFAULTS = { first: 0, full: 0, holiday: 0, mine: 0, calls: 0, evening: 20, morning: 7 }
const MONTHS_AHEAD = 12

export function parseSettings(text) {
  let saved = null
  try {
    saved = JSON.parse(text)
  } catch (e) {
    // Nothing saved yet, or unreadable: use the defaults.
  }
  const settings = { ...DEFAULTS, ...saved }
  for (const key of CATEGORIES) if (!WHEN[settings[key]]) settings[key] = 0
  if ([0, 1, 2].indexOf(settings.calls) < 0) settings.calls = 0 // calls.js CALL_WHEN
  if (EVENING_HOURS.indexOf(settings.evening) < 0) settings.evening = DEFAULTS.evening
  if (MORNING_HOURS.indexOf(settings.morning) < 0) settings.morning = DEFAULTS.morning
  return settings
}

export const anyOn = (settings) => settings.calls > 0 || CATEGORIES.some((key) => settings[key] > 0)

// Every day to be told about: { jd: { evening: [parts], morning: [parts] } }.
// A part is { name } or, with a checklist, { name, key, items }.
function collect(today, settings, mine, prep) {
  const days = {}
  const add = (jd, part, mode) => {
    if (!mode) return
    if (!days[jd]) days[jd] = { evening: [], morning: [] }
    const { evening, morning } = days[jd]
    const has = (list) => list.some((p) => p.name === part.name)
    if (mode & 1 && !has(evening)) evening.push(part)
    if (mode & 2 && !has(morning)) morning.push(part)
  }
  const withList = (name, jd, id, items) => (items.length ? { name, key: listKey(jd, id), items } : { name })
  if (settings.first || settings.full) {
    let month = lunarMonthAt(today)
    for (let i = 0; i < MONTHS_AHEAD; i++) {
      const name = lunarMonthName(month)
      const full = month.start + 14
      add(month.start, withList(`Mùng một tháng ${name}`, month.start, 'f', prep.first), settings.first)
      add(full, withList(`Rằm tháng ${name}`, full, 'r', prep.full), settings.full)
      month = nextLunarMonth(month)
    }
  }
  // Own events first, as the lists show them.
  const own = settings.mine ? mine.map((e) => ({ e, jd: nextLunar(today, e) })) : []
  const holidays = settings.holiday ? upcoming(today, []) : []
  const all = [...own.map(({ e, jd }) => ({ jd, part: withList(mineName(e), jd, mineId(e), eventItems(e)), mode: settings.mine })),
    ...holidays.map(({ jd, name }) => ({ jd, part: { name }, mode: settings.holiday }))]
  all.sort((a, b) => a.jd - b.jd)
  for (const { jd, part, mode } of all) add(jd, part, mode)
  return days
}

// Local time of an hour on a day, in UTC seconds.
const timeOf = (jd, hour) => {
  const { day, month, year } = fromJulianDay(jd)
  return Math.floor(new Date(year, month - 1, day, hour).getTime() / 1000)
}

/**
 * The next reminders, soonest first, at most MAX_ALARMS: [{ time (UTC seconds), text, note }].
 * Everything due at one time is a single reminder. note lets the reminder leave out items ticked later.
 * extra: { prep: lists of mùng 1 and rằm, people: "Gọi về nhà" }.
 */
export function planReminders(today, now, settings, mine, { prep = { first: [], full: [] }, people = [] } = {}) {
  const days = collect(today, settings, mine, prep)
  const notes = {}
  const note = (time) => {
    if (!notes[time]) notes[time] = { time, head: '', parts: [], calls: [] }
    return notes[time]
  }
  const add = (parts, jd, hour, prefix, target) => {
    if (!parts.length) return
    const time = timeOf(jd, hour) // the watch's local time
    if (time * 1000 <= now) return
    const date = fromJulianDay(target)
    Object.assign(note(time), { head: `${prefix} ${date.day}/${date.month}`, parts })
  }
  for (const key of Object.keys(days)) {
    const jd = Number(key)
    add(days[key].evening, jd - 1, settings.evening, 'Ngày mai', jd)
    add(days[key].morning, jd, settings.morning, 'Hôm nay', jd)
  }
  // One reminder per person: on the day the call is due, or the next time if that is over.
  if (settings.calls) {
    const hour = settings.calls === 1 ? settings.evening : settings.morning
    for (const person of people) {
      const { due } = callStatus(person, today)
      let day = Math.max(due, today)
      if (timeOf(day, hour) * 1000 <= now) day++
      const since = person.last === null ? 0 : day - person.last
      note(timeOf(day, hour)).calls.push(since ? `${WHO[person.who]} (${since} ngày)` : WHO[person.who])
    }
  }
  const next = Object.keys(notes).map((k) => notes[k]).sort((a, b) => a.time - b.time).slice(0, MAX_ALARMS)
    .map(({ time, head, parts, calls }) => ({
      time, note: { head, parts, calls: calls.length ? `Gọi về nhà: ${calls.join(', ')}` : '', tail: false },
    }))
  // The watch only plans when the app opens, so the last reminder asks for that.
  if (next.length) next[next.length - 1].note.tail = true
  return next.map((r) => ({ ...r, text: reminderText(r.note, {}) }))
}
