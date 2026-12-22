// Pure logic: formatting, amount entry, totals, bills and reminder planning.
import test from 'node:test'
import assert from 'node:assert/strict'
import { billStatus, MAX_ALARMS, parseCfg, planAlarms, reminderAt, statusText } from '../utils/bills.js'
import { addChip, byCategory, entryFor, MAX_AMOUNT, money, parseEntries, short, shiftMonth, stepAmount, summarize } from '../utils/money.js'

const at = (y, m, d, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime()

test('amounts are written the Vietnamese way', () => {
  assert.equal(money(1250000), '1.250.000đ')
  assert.equal(money(0), '0đ')
  assert.equal(money(-45000), '-45.000đ')
  assert.deepEqual([800, 45000, 12500, 100000, 999999, 1250000, 3000000, 12345678, 250000000, 2172830000].map(short),
    ['800đ', '45k', '12,5k', '100k', '999k', '1,25tr', '3tr', '12,3tr', '250tr', '2,17tỷ'])
})

test('steppers snap to a step that grows with the amount; chips add', () => {
  assert.equal(stepAmount(0, 1), 5000)
  assert.equal(stepAmount(37000, 1), 40000)
  assert.equal(stepAmount(37000, -1), 35000)
  assert.equal(stepAmount(100000, -1), 95000)
  assert.equal(stepAmount(100000, 1), 110000)
  assert.equal(stepAmount(5000, -1), 0)
  assert.equal(stepAmount(0, -1), 0)
  assert.equal(stepAmount(MAX_AMOUNT, 1), MAX_AMOUNT)
  assert.equal(addChip(addChip(0, 20000), 30000), 50000)
  assert.equal(addChip(MAX_AMOUNT - 1000, 500000), MAX_AMOUNT)
})

test('today, week (from Monday, across months), month, budget and trend', () => {
  const now = at(2026, 12, 2, 20) // Wednesday; the week started on Monday 30/11
  const months = {
    '2026-12': [entryFor(0, 50000, at(2026, 12, 1)), entryFor(1, 30000, at(2026, 12, 2, 8)), entryFor(2, 20000, at(2026, 12, 2, 9))],
    '2026-11': [entryFor(3, 400000, at(2026, 11, 29)), entryFor(3, 100000, at(2026, 11, 30))],
    '2026-07': [entryFor(6, 1000, at(2026, 7, 3))],
  }
  const cfg = parseCfg(JSON.stringify({ budget: 3100000 }))
  const s = summarize(months, cfg, now)
  assert.deepEqual([s.today.total, s.today.count, s.today.list[0][3]], [50000, 2, 20000])
  assert.equal(s.week.total, 200000)
  assert.equal(s.week.days, 3)
  assert.equal(s.month.total, 100000)
  assert.deepEqual(s.month.cats.slice(0, 3).map((c) => c.cat), [0, 1, 2])
  // 3.1tr - 50k spent before today, over the 30 days left including today.
  assert.equal(s.budget.perDay, Math.floor(3050000 / 30))
  assert.equal(s.budget.todayLeft, s.budget.perDay - 50000)
  assert.deepEqual(s.trend.map((m) => m.total), [1000, 0, 0, 0, 500000, 100000])
  assert.equal(s.last, null)
})

test('bad saved data is ignored, never fatal', () => {
  assert.deepEqual(parseEntries('nonsense'), [])
  assert.deepEqual(parseEntries('{"a":1}'), [])
  assert.deepEqual(parseEntries('[[1,60,0,5000],[0,1,1,1],[2,60,9,5000],[3,60,1,-5],"x",[4,60,1,1.5]]'), [[1, 60, 0, 5000]])
  const cfg = parseCfg('{"budget":-3,"bills":[{"k":0,"d":5},{"k":0,"d":6},{"k":99,"d":1},{"k":2,"d":40},null],"last":7}')
  assert.deepEqual(cfg, { budget: 0, bills: [{ k: 0, d: 5, a: 0, p: '', e: null }], last: null, pruned: '' })
  assert.deepEqual(parseCfg(''), { budget: 0, bills: [], last: null, pruned: '' })
  assert.equal(byCategory([]).length, 7)
})

test('bill status: due, overdue, paid, day 31 in short months, paid ahead', () => {
  const bill = { k: 0, d: 31, a: 0, p: '' }
  let s = billStatus(bill, at(2027, 2, 25))
  assert.equal(s.due.getDate(), 28)
  assert.equal(statusText(s), 'Còn 3 ngày')
  assert.equal(statusText(billStatus({ ...bill, d: 25 }, at(2027, 2, 25, 23))), 'Hạn hôm nay')
  assert.equal(statusText(billStatus({ ...bill, d: 26 }, at(2027, 2, 25))), 'Hạn ngày mai')
  assert.equal(statusText(billStatus({ ...bill, d: 20 }, at(2027, 2, 25))), 'Trễ 5 ngày')
  s = billStatus({ ...bill, d: 20, p: '2027-02' }, at(2027, 2, 25))
  assert.deepEqual([s.paid, s.ym, s.due.getDate()], [true, '2027-03', 20])
  // Paid on 29/12 from the early reminder of the bill due on 1/1.
  s = billStatus({ ...bill, d: 1, p: '2027-01' }, at(2026, 12, 30))
  assert.deepEqual([s.paid, s.ym], [true, '2027-02'])
})

test('reminders: 3 days before and on the day at 9:00, shared, bounded, skipping paid ones', () => {
  const now = at(2026, 12, 22, 10)
  const bills = [{ k: 0, d: 25, a: 1250000, p: '' }, { k: 1, d: 25, a: 0, p: '' }, { k: 2, d: 15, a: 0, p: '2026-12' }]
  const plan = planAlarms(bills, now)
  const sec = (y, m, d) => at(y, m, d, 9) / 1000
  assert.deepEqual(plan, [sec(2026, 12, 25), sec(2027, 1, 12), sec(2027, 1, 15), sec(2027, 1, 22), sec(2027, 1, 25)])
  const both = reminderAt(bills, sec(2026, 12, 25))
  assert.equal(both.title, 'Hôm nay hạn trả Điện, Nước')
  assert.equal(both.paid, null)
  const one = reminderAt(bills, sec(2027, 1, 12))
  assert.equal(one.title, 'Còn 3 ngày: Internet')
  assert.deepEqual(one.paid, { k: 2, ym: '2027-01' })
  assert.equal(reminderAt([{ ...bills[0], p: '2026-12' }], sec(2026, 12, 25)), null)
  // An early reminder in December for a bill due on 1/1.
  assert.deepEqual(reminderAt([{ k: 5, d: 1, a: 6500000, p: '2026-12' }], sec(2026, 12, 29)).paid, { k: 5, ym: '2027-01' })
  const many = Array.from({ length: 8 }, (_, k) => ({ k, d: k * 2 + 1, a: 0, p: '' }))
  assert.equal(planAlarms(many, now).length, MAX_ALARMS)
  assert.ok(planAlarms(many, now).every((t) => t * 1000 > now))
  assert.equal(shiftMonth('2026-12', 1), '2027-01')
})
