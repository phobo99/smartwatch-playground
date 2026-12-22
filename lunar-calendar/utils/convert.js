// The date converter's state: { fromLunar, day, month, leap, year }, always a real date.
import {
  fromJulianDay, julianDay, lunarYear, MAX_YEAR, MIN_YEAR, solarMonthLength, toLunar,
} from './calendar.js'

export function fromDay(jd, fromLunar) {
  const { day, month, year, leap = false } = fromLunar ? toLunar(jd) : fromJulianDay(jd)
  return { fromLunar, day, month, year, leap }
}

const lunarMonth = ({ month, year, leap }) => {
  const months = lunarYear(year)
  return months.find((m) => m.month === month && m.leap === leap) || months.find((m) => m.month === month)
}

export function toDay(value) {
  if (!value.fromLunar) return julianDay(value.day, value.month, value.year)
  return lunarMonth(value).start + value.day - 1
}

const wrap = (value, count) => ((value % count) + count) % count

/** Moves one field; days and months wrap, and the day is cut to the length of the month. */
export function step(value, field, by) {
  const next = { ...value }
  if (field === 'year') next.year = Math.min(MAX_YEAR, Math.max(MIN_YEAR, value.year + by))
  if (value.fromLunar) {
    // A leap month is one more stop between the regular months.
    const months = lunarYear(next.year)
    let found = lunarMonth(next)
    if (field === 'month') found = months[wrap(months.indexOf(found) + by, months.length)]
    next.month = found.month
    next.leap = found.leap
    if (field === 'day') next.day = wrap(value.day - 1 + by, found.length) + 1
    next.day = Math.min(next.day, found.length)
    return next
  }
  if (field === 'month') next.month = wrap(value.month - 1 + by, 12) + 1
  const length = solarMonthLength(next.month, next.year)
  if (field === 'day') next.day = wrap(value.day - 1 + by, length) + 1
  next.day = Math.min(next.day, length)
  return next
}
