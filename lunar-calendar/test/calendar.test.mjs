import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CHI, canChiMonth, countdowns, dayInfo, fromJulianDay, hourChi, julianDay, lunarToJulian, lunarYear,
  shiftMonth, solarTerm, termStarts, toLunar,
} from '../utils/calendar.js'
import { fromDay, step, toDay } from '../utils/convert.js'
import { solarToLunar } from '../utils/lunar.js'
import { ALMANAC, HKO_MONTHS, HKO_TERMS, TWELVE_DAYS } from './reference.mjs'

const jdOf = (text) => julianDay(...text.split('/').map(Number))
const hours = (list) => list.map((chi) => CHI[chi]).join(' ')

test('can-chi, solar term and giờ hoàng đạo match a published almanac', () => {
  for (const [date, day, month, year, term, lucky] of ALMANAC) {
    const info = dayInfo(jdOf(date))
    assert.deepEqual(
      [info.dayName, info.monthName, info.yearName, info.term, hours(info.hours)], [day, month, year, term, lucky], date,
    )
  }
  TWELVE_DAYS.forEach(([day, lucky], i) => {
    const info = dayInfo(julianDay(16 + i, 12, 2026))
    assert.deepEqual([info.dayName, hours(info.hours)], [day, lucky])
  })
  // Worked example on https://xemamlich.uhm.vn/calrules.html (Hồ Ngọc Đức): month 3 of 2004.
  assert.equal(canChiMonth(3, 2004), 'Mậu Thìn')
})

test('solar terms begin on the day published by the Hong Kong Observatory, moved to UTC+7', () => {
  const names = ['Tiểu hàn', 'Đại hàn', 'Lập xuân', 'Vũ thủy', 'Kinh trập', 'Xuân phân', 'Thanh minh', 'Cốc vũ',
    'Lập hạ', 'Tiểu mãn', 'Mang chủng', 'Hạ chí', 'Tiểu thử', 'Đại thử', 'Lập thu', 'Xử thử', 'Bạch lộ', 'Thu phân',
    'Hàn lộ', 'Sương giáng', 'Lập đông', 'Tiểu tuyết', 'Đại tuyết', 'Đông chí']
  let checked = 0
  for (const [year, list] of Object.entries(HKO_TERMS)) {
    list.split(/, ?/).forEach((item, i) => {
      const [, month, day, hour] = item.match(/(\d+)-(\d+) (\d+):/).map(Number)
      const jd = julianDay(day, month, Number(year)) - (hour < 1 ? 1 : 0)
      assert.equal(solarTerm(jd), names[i], `${year} ${item}`)
      assert.ok(termStarts(jd), `${year} ${item}`)
      checked++
    })
  }
  assert.equal(checked, 9 * 24)
})

test('month starts match the Hong Kong Observatory, apart from the known UTC+7 differences', () => {
  // These new moons are between 00:00 and 01:00 in Hong Kong, so still the day before in Vietnam.
  // xemlicham.com gives day 1 on the day before each of them, as we do.
  const known = ['15/12/2020', '3/2/2030', '22/4/2031', '12/3/2032', '13/9/2034']
  const different = []
  for (const [year, list] of Object.entries(HKO_MONTHS)) {
    for (const item of list.split(' ')) {
      const [, day, month, lunarMonth] = item.match(/(\d+)\/(\d+)=(\d+)/).map(Number)
      const lunar = toLunar(julianDay(day, month, Number(year)))
      if (lunar.day !== 1 || lunar.month !== lunarMonth) different.push(`${day}/${month}/${year}`)
    }
  }
  assert.deepEqual(different, known)
  for (const date of known) assert.equal(toLunar(jdOf(date) - 1).day, 1)
})
test('the month table gives the same answer as the direct conversion for every day of 1900-2100', () => {
  for (let jd = julianDay(1, 1, 1900); jd <= julianDay(31, 12, 2100); jd++) {
    const { day, month, year } = fromJulianDay(jd)
    const { length, ...lunar } = toLunar(jd)
    const direct = solarToLunar(day, month, year)
    if (lunar.day !== direct.day || lunar.month !== direct.month || lunar.year !== direct.year || lunar.leap !== direct.leap) {
      assert.deepEqual(lunar, direct, `${day}/${month}/${year}`)
    }
    assert.ok(length === 29 || length === 30)
  }
})

test('lunar to solar and back for every lunar month of 1900-2100, leap months included', () => {
  let leaps = 0
  for (let year = 1900; year <= 2100; year++) {
    const months = lunarYear(year)
    assert.ok(months.length === 12 || months.length === 13)
    for (const { month, leap, length } of months) {
      if (leap) leaps++
      for (const day of [1, 15, length]) {
        const value = { fromLunar: true, day, month, leap, year }
        const jd = toDay(value)
        const { day: d, month: m, year: y } = fromJulianDay(jd)
        assert.deepEqual(solarToLunar(d, m, y), { day, month, year, leap })
        assert.deepEqual(fromDay(jd, true), value)
        if (!leap) assert.equal(lunarToJulian(day, month, year), jd)
      }
    }
  }
  assert.ok(leaps >= 70) // 7 in every 19 years
})

test('known dates: Tết, leap months 6/2025 and 11/2033', () => {
  const tet = { 1968: '29/1/1968', 1985: '21/1/1985', 2007: '17/2/2007', 2026: '17/2/2026', 2027: '6/2/2027', 2030: '2/2/2030' }
  for (const year of Object.keys(tet)) assert.equal(lunarToJulian(1, 1, Number(year)), jdOf(tet[year]))
  assert.deepEqual(toLunar(jdOf('25/7/2025')), { day: 1, month: 6, year: 2025, leap: true, length: 29 })
  assert.deepEqual(lunarYear(2033).filter((m) => m.leap).map((m) => m.month), [11])
})

test('days the original formula got wrong', () => {
  // HKO tables for 2054 and xemlicham.com: 7/5/2054 is 30/3.
  assert.deepEqual(solarToLunar(7, 5, 2054), { day: 30, month: 3, year: 2054, leap: false })
  assert.deepEqual(solarToLunar(9, 4, 2062), { day: 30, month: 2, year: 2062, leap: false })
})

test('day 30 of a short month becomes day 29', () => {
  assert.equal(lunarToJulian(30, 12, 2026), jdOf('5/2/2027')) // the last month of Bính Ngọ has 29 days
  assert.equal(lunarToJulian(30, 12, 2026) + 1, lunarToJulian(1, 1, 2027))
})

test('countdowns match a day-by-day search for 2025-2028', () => {
  const next = {}
  for (let jd = jdOf('1/3/2029'); jd >= jdOf('1/1/2025'); jd--) {
    const { day, month, leap } = toLunar(jd)
    if (day === 1) next.firstDay = jd
    if (day === 15) next.fullMoon = jd
    if (day === 1 && month === 1 && !leap) next.tet = jd
    if (jd >= jdOf('1/1/2029')) continue
    assert.deepEqual(countdowns(jd), { firstDay: next.firstDay - jd, fullMoon: next.fullMoon - jd, tet: next.tet - jd })
  }
})

test('hours and month navigation', () => {
  assert.deepEqual([0, 1, 2, 3, 12, 22, 23].map((h) => CHI[hourChi(h)]), ['Tý', 'Sửu', 'Sửu', 'Dần', 'Ngọ', 'Hợi', 'Tý'])
  assert.deepEqual(shiftMonth({ month: 12, year: 2026 }, 1), { month: 1, year: 2027 })
  assert.deepEqual(shiftMonth({ month: 1, year: 2027 }, -1), { month: 12, year: 2026 })
  assert.deepEqual(shiftMonth({ month: 2, year: 2027 }, -12), { month: 2, year: 2026 })
})

test('converter steps always land on a real date', () => {
  const solar = (day, month, year) => ({ fromLunar: false, day, month, year, leap: false })
  assert.deepEqual(step(solar(31, 1, 2027), 'month', 1), solar(28, 2, 2027))
  assert.deepEqual(step(solar(29, 2, 2028), 'year', 1), solar(28, 2, 2029))
  assert.deepEqual(step(solar(30, 12, 2026), 'day', 5), solar(4, 12, 2026))
  assert.equal(step(solar(1, 1, 2099), 'year', 10).year, 2100)
  assert.equal(step(solar(1, 1, 1905), 'year', -10).year, 1900)

  const lunar = (day, month, year, leap = false) => ({ fromLunar: true, day, month, year, leap })
  assert.deepEqual(step(lunar(1, 6, 2025), 'month', 1), lunar(1, 6, 2025, true))
  assert.deepEqual(step(lunar(1, 6, 2025, true), 'month', 1), lunar(1, 7, 2025))
  assert.deepEqual(step(lunar(1, 6, 2025, true), 'year', 1), lunar(1, 6, 2026))
  assert.deepEqual(step(lunar(1, 1, 2025), 'month', -1), lunar(1, 12, 2025))
  assert.equal(step(lunar(29, 6, 2025, true), 'day', 1).day, 1) // that month has 29 days
  let value = lunar(30, 1, 1900)
  for (let i = 0; i < 3000; i++) {
    value = step(value, ['month', 'year', 'day'][i % 3], [1, 1, 5, -3, -1][i % 5])
    assert.deepEqual(fromDay(toDay(value), true), value)
  }
})
