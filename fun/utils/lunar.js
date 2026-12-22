// Vietnamese lunar calendar (UTC+7), after Ho Ngoc Duc's algorithm.
// The watch's built-in lunar API only works when the system language is Chinese.

const TZ = 7
const RAD = Math.PI / 180

// Counts the costly step, so tests can keep every screen within a budget.
export const stats = { newMoons: 0 }

export function julianDay(d, m, y) {
  const a = Math.floor((14 - m) / 12)
  const yy = y + 4800 - a
  const mm = m + 12 * a - 3
  return (
    d +
    Math.floor((153 * mm + 2) / 5) +
    365 * yy +
    Math.floor(yy / 4) -
    Math.floor(yy / 100) +
    Math.floor(yy / 400) -
    32045
  )
}

// Local day number of the k-th new moon since 1900-01-01.
function newMoonDay(k) {
  stats.newMoons++
  const T = k / 1236.85
  const T2 = T * T
  const T3 = T2 * T
  let jd = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3
  jd += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * RAD)
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3
  let c = (0.1734 - 0.000393 * T) * Math.sin(M * RAD) + 0.0021 * Math.sin(2 * RAD * M)
  c += -0.4068 * Math.sin(Mpr * RAD) + 0.0161 * Math.sin(2 * RAD * Mpr)
  c -= 0.0004 * Math.sin(3 * RAD * Mpr)
  c += 0.0104 * Math.sin(2 * RAD * F) - 0.0051 * Math.sin((M + Mpr) * RAD)
  c -= 0.0074 * Math.sin((M - Mpr) * RAD)
  c += 0.0004 * Math.sin((2 * F + M) * RAD) - 0.0004 * Math.sin((2 * F - M) * RAD)
  c -= 0.0006 * Math.sin((2 * F + Mpr) * RAD)
  c += 0.001 * Math.sin((2 * F - Mpr) * RAD) + 0.0005 * Math.sin((2 * Mpr + M) * RAD)
  const deltaT =
    T < -11
      ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3
      : -0.000278 + 0.000265 * T + 0.000262 * T2
  return Math.floor(jd + c - deltaT + 0.5 + TZ / 24)
}

// The sun's ecliptic longitude (0-360 degrees) at local midnight, when the day begins.
export function sunLongitude(dayNumber) {
  const T = (dayNumber - 2451545.5 - TZ / 24) / 36525
  const T2 = T * T
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2
  let L = L0 + (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(RAD * M)
  L += (0.019993 - 0.000101 * T) * Math.sin(2 * RAD * M) + 0.00029 * Math.sin(3 * RAD * M)
  return L - 360 * Math.floor(L / 360)
}

const sunSector = (dayNumber) => Math.floor(sunLongitude(dayNumber) / 30)

// First day of lunar month 11 (the month holding the winter solstice).
function month11Start(y) {
  const k = Math.floor((julianDay(31, 12, y) - 2415021) / 29.530588853)
  const nm = newMoonDay(k)
  return sunSector(nm) >= 9 ? newMoonDay(k - 1) : nm
}

function leapMonthOffset(a11) {
  const k = Math.floor((a11 - 2415021.076998695) / 29.530588853 + 0.5)
  let i = 1
  let last
  let arc = sunSector(newMoonDay(k + i))
  do {
    last = arc
    i++
    arc = sunSector(newMoonDay(k + i))
  } while (arc !== last && i < 14)
  return i - 1
}

/** @returns {{ day: number, month: number, year: number, leap: boolean }} */
export function solarToLunar(d, m, y) {
  const dayNumber = julianDay(d, m, y)
  const k = Math.floor((dayNumber - 2415021.076998695) / 29.530588853)
  let monthStart = newMoonDay(k + 1)
  if (monthStart > dayNumber) monthStart = newMoonDay(k)
  // The estimate of k is one too high on 7/5/2054 and 9/4/2062, which gave "day 0".
  if (monthStart > dayNumber) monthStart = newMoonDay(k - 1)

  let a11 = month11Start(y)
  let b11 = a11
  let year
  if (a11 >= monthStart) {
    year = y
    a11 = month11Start(y - 1)
  } else {
    year = y + 1
    b11 = month11Start(y + 1)
  }

  const diff = Math.floor((monthStart - a11) / 29)
  let month = diff + 11
  let leap = false
  if (b11 - a11 > 365) {
    const offset = leapMonthOffset(a11)
    if (diff >= offset) {
      month = diff + 10
      leap = diff === offset
    }
  }
  if (month > 12) month -= 12
  if (month >= 11 && diff < 4) year -= 1
  return { day: dayNumber - monthStart + 1, month, year, leap }
}

/**
 * The 12 or 13 lunar months from month 11 of year y-1 up to `end`, the start of month 11 of year y.
 * Same rules as solarToLunar, but about 16 new moons for a whole year instead of 5 per day.
 */
export function lunarMonths(y) {
  const a11 = month11Start(y - 1)
  const end = month11Start(y)
  const k = Math.floor((a11 - 2415021.076998695) / 29.530588853 + 0.5)
  const count = end - a11 > 365 ? 13 : 12
  const offset = count === 13 ? leapMonthOffset(a11) : count
  const months = []
  for (let i = 0; i < count; i++) {
    const index = (i >= offset ? i - 1 : i) + 10 // 10 is month 11
    months.push({
      start: i === 0 ? a11 : newMoonDay(k + i),
      month: (index % 12) + 1,
      year: index < 12 ? y - 1 : y,
      leap: i === offset,
    })
  }
  months.forEach((item, i) => {
    item.length = (i + 1 < count ? months[i + 1].start : end) - item.start
  })
  return { months, end }
}
