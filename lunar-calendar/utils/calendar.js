// Pure calendar logic. Days are passed around as Julian day numbers (jd).
import { julianDay, lunarMonths, sunLongitude } from './lunar.js'

const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý']
export const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi']
const WEEKDAYS = ['Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy', 'Chủ nhật']
const SHORT_WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

// One name for every 15 degrees of the sun's longitude, from 0 (spring equinox).
const TERMS = [
  'Xuân phân', 'Thanh minh', 'Cốc vũ', 'Lập hạ', 'Tiểu mãn', 'Mang chủng',
  'Hạ chí', 'Tiểu thử', 'Đại thử', 'Lập thu', 'Xử thử', 'Bạch lộ',
  'Thu phân', 'Hàn lộ', 'Sương giáng', 'Lập đông', 'Tiểu tuyết', 'Đại tuyết',
  'Đông chí', 'Tiểu hàn', 'Đại hàn', 'Lập xuân', 'Vũ thủy', 'Kinh trập',
]

// Giờ hoàng đạo by the chi of the day (Tý and Ngọ share a row, and so on); hours are chi indexes.
const LUCKY_HOURS = [
  [0, 1, 3, 6, 8, 9],
  [2, 3, 5, 8, 10, 11],
  [0, 1, 4, 5, 7, 10],
  [0, 2, 3, 6, 7, 9],
  [2, 4, 5, 8, 9, 11],
  [1, 4, 6, 7, 10, 11],
]

export const MIN_YEAR = 1900
export const MAX_YEAR = 2100
const UNIX_EPOCH_JD = 2440588
const FULL_MOON = 15

const pair = (can, chi) => `${CAN[can % 10]} ${CHI[chi % 12]}`
export const canChiYear = (year) => pair(year + 6, year + 8)
export const canChiMonth = (month, year) => pair(year * 12 + month + 3, month + 1)
export const canChiDay = (jd) => pair(jd + 9, jd + 1)

export const weekdayName = (jd) => WEEKDAYS[jd % 7]
export const shortWeekday = (jd) => SHORT_WEEKDAYS[jd % 7]

export const luckyHours = (jd) => LUCKY_HOURS[(jd + 1) % 6]
export const hourChi = (hour) => Math.floor((hour + 1) / 2) % 12

// The term in force at the end of the day, so the day a term begins already carries its name.
const termIndex = (jd) => Math.floor(sunLongitude(jd + 1) / 15)
export const solarTerm = (jd) => TERMS[termIndex(jd)]
export const termStarts = (jd) => termIndex(jd) !== termIndex(jd - 1)

export function fromJulianDay(jd) {
  const date = new Date((jd - UNIX_EPOCH_JD) * 86400000)
  return { day: date.getUTCDate(), month: date.getUTCMonth() + 1, year: date.getUTCFullYear() }
}

const years = {}
function monthsOf(year) {
  if (!years[year]) years[year] = lunarMonths(year)
  return years[year]
}

/** The lunar month holding a day: { start, length, month, year, leap }. */
export function lunarMonthAt(jd) {
  const { year } = fromJulianDay(jd)
  const { months, end } = monthsOf(year)
  const list = jd < end ? months : monthsOf(year + 1).months
  let i = list.length - 1
  while (list[i].start > jd) i--
  return list[i]
}

export const nextLunarMonth = ({ start, length }) => lunarMonthAt(start + length)

/** "Giêng", "2" ... "Chạp", with "nhuận" for a leap month. */
export const lunarMonthName = ({ month, leap }) =>
  `${{ 1: 'Giêng', 12: 'Chạp' }[month] || month}${leap ? ' nhuận' : ''}`

/** All months of a lunar year in order, the leap one included. */
export function lunarYear(year) {
  const all = [...monthsOf(year).months, ...monthsOf(year + 1).months]
  return all.filter((item) => item.year === year)
}

export function toLunar(jd) {
  const { start, length, month, year, leap } = lunarMonthAt(jd)
  return { day: jd - start + 1, month, year, leap, length }
}

/** Day 30 of a 29-day month becomes day 29. Months are regular ones, never the leap one. */
export function lunarToJulian(day, month, year) {
  // Months 11 and 12 are at the start of the next year's table.
  const { months } = monthsOf(month >= 11 ? year + 1 : year)
  const found = months.find((item) => item.month === month && item.year === year && !item.leap)
  return found.start + Math.min(day, found.length) - 1
}

/** Everything the screens show about one day. */
export function dayInfo(jd) {
  const lunar = toLunar(jd)
  return {
    jd,
    solar: fromJulianDay(jd),
    weekday: weekdayName(jd),
    lunar,
    dayName: canChiDay(jd),
    monthName: canChiMonth(lunar.month, lunar.year),
    yearName: canChiYear(lunar.year),
    term: solarTerm(jd),
    termStarts: termStarts(jd),
    hours: luckyHours(jd),
  }
}

/** Days until the next mùng một, rằm and Tết; 0 means today. */
export function countdowns(today) {
  const current = lunarMonthAt(today)
  const day = today - current.start + 1
  const next = nextLunarMonth(current)
  const tet = lunarToJulian(1, 1, current.year)
  return {
    firstDay: (day === 1 ? current.start : next.start) - today,
    fullMoon: (day <= FULL_MOON ? current.start : next.start) + FULL_MOON - 1 - today,
    tet: (tet >= today ? tet : lunarToJulian(1, 1, current.year + 1)) - today,
  }
}

export function solarMonthLength(month, year) {
  const next = shiftMonth({ month, year }, 1)
  return julianDay(1, next.month, next.year) - julianDay(1, month, year)
}

export function shiftMonth({ month, year }, step) {
  const index = year * 12 + month - 1 + step
  return { month: (index % 12) + 1, year: Math.floor(index / 12) }
}

export { julianDay }
