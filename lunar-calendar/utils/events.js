// Holidays and the user's own lunar events. Both follow the same rules:
// they repeat every year in the regular month (never the leap one),
// and day 30 falls on day 29 when the month has only 29 days.
import {
  fromJulianDay, julianDay, lunarToJulian, shortWeekday, termStarts, toLunar,
} from './calendar.js'
import { cleanItems } from './prep.js'

// off: a paid public holiday, or the first year it became one. since: first year it exists.
// quiet: shown on its day only, not in lists or reminders.
// Sources: Labour Code; National Assembly resolution 28/2026/QH16 (24/11, from 2026) and the 2026
// amendment in force from 1/3/2027 (27/7); vi.wikipedia.org "Các ngày lễ ở Việt Nam" for the rest.
const SOLAR = [
  { day: 1, month: 1, name: 'Tết Dương lịch', off: true },
  { day: 27, month: 2, name: 'Ngày Thầy thuốc', since: 1955 },
  { day: 8, month: 3, name: 'Quốc tế Phụ nữ', since: 1910 },
  { day: 30, month: 4, name: 'Ngày Thống nhất', since: 1975, off: true },
  { day: 1, month: 5, name: 'Quốc tế Lao động', off: true },
  { day: 1, month: 6, name: 'Quốc tế Thiếu nhi', since: 1950 },
  { day: 28, month: 6, name: 'Ngày Gia đình', since: 2001 },
  { day: 27, month: 7, name: 'Thương binh Liệt sĩ', since: 1947, off: 2027 },
  { day: 2, month: 9, name: 'Quốc khánh', since: 1945, off: true },
  { day: 20, month: 10, name: 'Phụ nữ Việt Nam', since: 1930 },
  { day: 20, month: 11, name: 'Nhà giáo Việt Nam', since: 1982 },
  { day: 24, month: 11, name: 'Ngày Văn hóa Việt Nam', since: 2026, off: 2026 },
  { day: 22, month: 12, name: 'Quân đội Nhân dân', since: 1944 },
  { day: 25, month: 12, name: 'Giáng sinh' },
]

const LUNAR = [
  { day: 1, month: 1, name: 'Tết Nguyên Đán', off: true },
  { day: 2, month: 1, name: 'Mùng 2 Tết', off: true, quiet: true },
  { day: 3, month: 1, name: 'Mùng 3 Tết', off: true, quiet: true },
  { day: 15, month: 1, name: 'Rằm tháng Giêng' },
  { day: 3, month: 3, name: 'Tết Hàn thực' },
  { day: 10, month: 3, name: 'Giỗ Tổ Hùng Vương', off: true },
  { day: 15, month: 4, name: 'Lễ Phật Đản' },
  { day: 5, month: 5, name: 'Tết Đoan Ngọ' },
  { day: 7, month: 7, name: 'Thất Tịch' },
  { day: 15, month: 7, name: 'Lễ Vu Lan' },
  { day: 15, month: 8, name: 'Tết Trung Thu' },
  { day: 15, month: 10, name: 'Tết Hạ Nguyên' },
  { day: 23, month: 12, name: 'Ông Công ông Táo' },
  { day: 30, month: 12, name: 'Giao thừa' },
]

const THANH_MINH = 'Tết Thanh minh' // the day the solar term begins, 4 to 6 April

export const TYPES = ['Giỗ', 'Sinh nhật', 'Kỷ niệm', 'Ngày cúng', 'Việc nhà']
export const PEOPLE = [
  '', 'ông nội', 'bà nội', 'ông ngoại', 'bà ngoại', 'bố', 'mẹ', 'vợ', 'chồng',
  'con', 'anh', 'chị', 'em', 'cô', 'dì', 'chú', 'bác', 'cậu', 'cụ', 'bạn',
]
export const MAX_MINE = 12

const between = (value, min, max) => Number.isInteger(value) && value >= min && value <= max

/** Saved events; anything unreadable is dropped. items (3.1): its own checklist, kept only when valid. */
export function parseMine(text) {
  try {
    return JSON.parse(text).filter((e) => e && between(e.type, 0, TYPES.length - 1)
      && between(e.who, 0, PEOPLE.length - 1) && between(e.day, 1, 30) && between(e.month, 1, 12)).slice(0, MAX_MINE)
      .map(({ type, who, day, month, items }) => {
        const own = cleanItems(items)
        return own ? { type, who, day, month, items: own } : { type, who, day, month }
      })
  } catch (e) {
    return []
  }
}

export const mineName = ({ type, who }) => `${TYPES[type]} ${PEOPLE[who]}`.trim()

const isOff = ({ off }, year) => off === true || off <= year
const kindOf = (holiday, year) => (isOff(holiday, year) ? 'off' : 'day')

function nextSolar(from, { day, month, since = 0 }) {
  const year = Math.max(fromJulianDay(from).year, since)
  const jd = julianDay(day, month, year)
  return jd >= from ? jd : julianDay(day, month, year + 1)
}

/** First occurrence on or after a day. */
export function nextLunar(from, { day, month }) {
  const { year } = toLunar(from)
  const jd = lunarToJulian(day, month, year)
  return jd >= from ? jd : lunarToJulian(day, month, year + 1)
}

function thanhMinh(year) {
  let jd = julianDay(4, 4, year)
  while (!termStarts(jd)) jd++
  return jd
}

const nextThanhMinh = (from) => {
  const { year } = fromJulianDay(from)
  const jd = thanhMinh(year)
  return jd >= from ? jd : thanhMinh(year + 1)
}

/** The next occurrence of each holiday and own event, soonest first: { jd, name, kind, date }. */
export function upcoming(from, mine) {
  const make = (jd, name, item) => ({ jd, name, kind: kindOf(item, fromJulianDay(jd).year) })
  return [
    ...mine.map((e) => ({ jd: nextLunar(from, e), name: mineName(e), kind: 'mine' })),
    ...LUNAR.filter((h) => !h.quiet).map((h) => make(nextLunar(from, h), h.name, h)),
    ...SOLAR.map((h) => make(nextSolar(from, h), h.name, h)),
    make(nextThanhMinh(from), THANH_MINH, {}),
  ].sort((a, b) => a.jd - b.jd)
}

/** Holidays and own events of one day: [{ name, kind }]. */
const sameLunar = (lunar) => (e) => !lunar.leap && e.month === lunar.month
  && Math.min(e.day, lunar.length) === lunar.day

/** Own events that fall on a lunar day. */
export const mineOn = (lunar, mine) => mine.filter(sameLunar(lunar))

export function eventsOn(jd, solar, lunar, mine) {
  const found = [
    ...mineOn(lunar, mine).map((e) => ({ name: mineName(e), kind: 'mine' })),
    ...LUNAR.filter(sameLunar(lunar)).map((h) => ({ name: h.name, kind: kindOf(h, solar.year) })),
    ...SOLAR.filter((h) => h.day === solar.day && h.month === solar.month && solar.year >= (h.since || 0))
      .map((h) => ({ name: h.name, kind: kindOf(h, solar.year) })),
  ]
  if (solar.month === 4 && solar.day >= 4 && solar.day <= 6 && termStarts(jd)) {
    found.push({ name: THANH_MINH, kind: 'day' })
  }
  return found
}

/** One solar month: empty cells before day 1 (Monday first), then one entry per day. */
export function monthGrid(month, year, mine) {
  const first = julianDay(1, month, year)
  const days = []
  let jd = first
  let solar = fromJulianDay(jd)
  while (solar.month === month) {
    const lunar = toLunar(jd)
    days.push({
      jd,
      day: solar.day,
      lunar: lunar.day === 1 ? `1/${lunar.month}${lunar.leap ? 'n' : ''}` : `${lunar.day}`,
      special: lunar.day === 1 || lunar.day === 15,
      event: eventsOn(jd, solar, lunar, mine).length > 0,
    })
    jd++
    solar = fromJulianDay(jd)
  }
  return { offset: first % 7, days }
}

const lunarLabel = (jd) => {
  const { day, month, leap } = toLunar(jd)
  return `${day}/${month}${leap ? 'n' : ''} âm`
}
export function dateLabel(jd) {
  const { day, month } = fromJulianDay(jd)
  return `${shortWeekday(jd)} ${day}/${month} · ${lunarLabel(jd)}`
}
