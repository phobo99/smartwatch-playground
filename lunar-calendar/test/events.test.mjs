import test from 'node:test'
import assert from 'node:assert/strict'
import { fromJulianDay, julianDay, toLunar } from '../utils/calendar.js'
import { eventsOn, MAX_MINE, mineName, monthGrid, nextLunar, parseMine, upcoming } from '../utils/events.js'
import { anyOn, MAX_ALARMS, parseSettings, planReminders } from '../utils/reminders.js'

const TODAY = julianDay(21, 12, 2026)
const date = (jd) => Object.values(fromJulianDay(jd)).join('/')
const event = (day, month, type = 0, who = 0) => ({ type, who, day, month })
const on = (day, month, year, mine = []) => {
  const jd = julianDay(day, month, year)
  return eventsOn(jd, fromJulianDay(jd), toLunar(jd), mine)
}

test('the holidays of the coming year', () => {
  const list = upcoming(TODAY, [])
  const found = Object.fromEntries(list.map(({ name, jd }) => [name, date(jd)]))
  // Solar dates of 2027 for the lunar days, as published by xemlicham.com.
  for (const [name, expected] of Object.entries({
    'Tết Dương lịch': '1/1/2027', 'Ông Công ông Táo': '30/1/2027', 'Giao thừa': '5/2/2027', 'Tết Nguyên Đán': '6/2/2027',
    'Rằm tháng Giêng': '20/2/2027', 'Giỗ Tổ Hùng Vương': '16/4/2027', 'Ngày Thống nhất': '30/4/2027',
    'Quốc tế Lao động': '1/5/2027', 'Tết Đoan Ngọ': '9/6/2027', 'Lễ Vu Lan': '16/8/2027', 'Quốc khánh': '2/9/2027',
    'Tết Trung Thu': '15/9/2027', 'Tết Thanh minh': '5/4/2027',
  })) assert.equal(found[name], expected, name)
  assert.equal(new Set(list.map((e) => e.name)).size, list.length)
  assert.ok(list.every((e, i) => e.jd >= TODAY && e.jd <= TODAY + 385 && (!i || e.jd >= list[i - 1].jd)))
  assert.ok(list.every(({ name }) => name.length <= 23)) // one line on the watch
})

test('holidays that began recently', () => {
  assert.deepEqual(on(24, 11, 2025), [])
  assert.deepEqual(on(24, 11, 2026), [{ name: 'Ngày Văn hóa Việt Nam', kind: 'off' }])
  assert.equal(on(27, 7, 2026)[0].kind, 'day')
  assert.equal(on(27, 7, 2027)[0].kind, 'off')
  assert.equal(upcoming(julianDay(1, 1, 2025), []).find((e) => e.name === 'Ngày Văn hóa Việt Nam').jd, julianDay(24, 11, 2026))
})

test('own events repeat every year, on the regular month, with day 30 cut to 29', () => {
  const death = event(1, 6, 0, 6)
  assert.equal(mineName(death), 'Giỗ mẹ')
  // Lunar 2025 has month 6 (from 25/6) and leap month 6 (from 25/7).
  assert.equal(date(nextLunar(julianDay(1, 6, 2025), death)), '25/6/2025')
  assert.equal(date(nextLunar(julianDay(26, 6, 2025), death)), '14/7/2026') // skips the leap month
  assert.deepEqual(on(25, 6, 2025, [death]).map((e) => e.name), ['Giỗ mẹ'])
  assert.deepEqual(on(25, 7, 2025, [death]), [])

  const last = event(30, 12)
  assert.equal(date(nextLunar(TODAY, last)), '5/2/2027') // 29 days
  const names = on(5, 2, 2027, [last]).map((e) => e.name)
  assert.deepEqual(names, ['Giỗ', 'Giao thừa'])
  assert.deepEqual(on(4, 2, 2027, [last]), [])

  // Every year has exactly one occurrence, and the day view agrees with the countdown.
  for (const e of [last, event(30, 2), event(15, 7), event(1, 11), death]) {
    let jd = nextLunar(julianDay(1, 1, 2020), e)
    for (let i = 0; i < 30; i++) {
      const { day, month, year } = fromJulianDay(jd)
      assert.equal(on(day, month, year, [e]).filter((x) => x.kind === 'mine').length, 1)
      const next = nextLunar(jd + 1, e)
      assert.ok(next - jd > 350 && next - jd < 386)
      jd = next
    }
  }
})

test('the month grid', () => {
  const grid = monthGrid(7, 2025, [event(1, 6)])
  assert.equal(grid.offset, 1) // 1 July 2025 is a Tuesday
  assert.equal(grid.days.length, 31)
  assert.equal(grid.days[24].lunar, '1/6n')
  assert.equal(grid.days[24].event, false)
  assert.equal(monthGrid(6, 2025, [event(1, 6)]).days[24].event, true)
  assert.equal(monthGrid(2, 2028, []).days.length, 29)
  assert.equal(monthGrid(12, 2026, []).days.length, 31)
})

test('unreadable saved data is dropped', () => {
  for (const text of ['', 'null', '{', '{"a":1}']) assert.deepEqual(parseMine(text), [])
  const good = event(10, 3)
  assert.deepEqual(parseMine(JSON.stringify([good, null, event(31, 1), event(1, 13), { day: 1 }, event(1, 1, 99)])), [good])
  assert.equal(parseMine(JSON.stringify(Array(40).fill(good))).length, MAX_MINE)
  for (const text of ['', 'null', '{"first":9,"evening":3}']) {
    assert.deepEqual(parseSettings(text), { first: 0, full: 0, holiday: 0, mine: 0, calls: 0, evening: 20, morning: 7 })
  }
})

const NOW = new Date(2026, 11, 21, 8).getTime()
const plan = (changes, mine = [], now = NOW) => planReminders(TODAY, now, { ...parseSettings(''), ...changes }, mine)
const at = ({ time }) => {
  const d = new Date(time * 1000)
  return `${d.getDate()}/${d.getMonth() + 1} ${d.getHours()}:${d.getMinutes()}`
}

test('reminders come at the chosen time, once per day and time', () => {
  assert.deepEqual(plan({}), [])
  assert.equal(anyOn(parseSettings('')), false)

  const full = plan({ full: 1 })
  assert.equal(at(full[0]), '22/12 20:0') // rằm is 23/12
  assert.equal(full[0].text, 'Ngày mai 23/12: Rằm tháng 11')
  assert.equal(at(plan({ full: 2, morning: 6 })[0]), '23/12 6:0')
  assert.deepEqual(plan({ full: 3 }).slice(0, 2).map(at), ['22/12 20:0', '23/12 7:0'])

  const tet = plan({ first: 2, holiday: 2 }).find((r) => at(r) === '6/2 7:0')
  assert.equal(tet.text, 'Hôm nay 6/2: Mùng một tháng Giêng, Tết Nguyên Đán')
  const names = plan({ full: 2, holiday: 2 }).find((r) => at(r) === '20/2 7:0').text
  assert.equal(names, 'Hôm nay 20/2: Rằm tháng Giêng') // the holiday has the same name

  const mine = plan({ mine: 1 }, [event(10, 3, 0, 2)])
  assert.equal(mine.length, 1)
  assert.match(mine[0].text, /^Ngày mai 16\/4: Giỗ bà nội \(Mua hoa, Mua hoa quả, Thắp hương, Nấu cỗ, Mời họ hàng\)\. Mở app/)
})

test('reminders are limited, sorted and in the future', () => {
  const all = plan({ first: 3, full: 3, holiday: 3, mine: 3 }, Array.from({ length: 12 }, (_, i) => event(i + 1, i + 1)))
  assert.equal(all.length, MAX_ALARMS)
  assert.ok(all.every((r, i) => r.time * 1000 > NOW && (!i || r.time > all[i - 1].time)))
  assert.match(all[MAX_ALARMS - 1].text, /Mở app/)
  // 15:00 on the day itself: this morning's reminder is over.
  const late = planReminders(julianDay(23, 12, 2026), new Date(2026, 11, 23, 15).getTime(), { ...parseSettings(''), full: 2 }, [])
  assert.notEqual(at(late[0]), '23/12 7:0')
})
