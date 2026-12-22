// Pure logic: entries, streaks across the 120-day window, statistics, reminder times.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  bookSummary, dayKey, heatMap, HISTORY_DAYS, initialState, monthRate, parseState, setBook, setReminder, setTarget,
  setValue, settle, shiftDay, streaks, tap, toggleHabit, weekGrid, MAX_ACTIVE, CATALOG,
} from '../utils/habits.js'
import { laterTime, messageFor, parseParam, reminderTimes } from '../utils/remind.js'

const NOW = new Date(2026, 11, 22, 19, 40).getTime() // Tuesday
const DAY = 86400000
const TODAY = dayKey(NOW)
const with_ = (...ids) => ids.reduce((s, id) => toggleHabit(s, NOW, id), initialState(NOW))
// Marks `id` done on the days `back` days ago, writing the log directly.
const done = (s, id, backs, entry = 1) => {
  const log = { ...s.log }
  backs.forEach((b) => { const d = shiftDay(TODAY, -b); log[d] = { ...(log[d] || {}), [id]: entry } })
  return { ...s, log }
}

test('days', () => {
  assert.equal(TODAY, '2026-12-22')
  assert.equal(shiftDay('2026-12-31', 1), '2027-01-01')
  assert.equal(shiftDay('2024-03-01', -1), '2024-02-29')
})

test('tap ticks a check and adds steps to a count; pages go to the year', () => {
  let s = with_('read', 'exercise')
  s = tap(s, NOW, 'exercise')
  assert.equal(s.log[TODAY].exercise, 1)
  s = tap(s, NOW, 'exercise')
  assert.equal(s.log[TODAY], undefined)
  s = tap(tap(tap(tap(s, NOW, 'read'), NOW, 'read'), NOW, 'read'), NOW, 'read')
  assert.deepEqual(s.log[TODAY].read, [20, 20])
  assert.equal(s.book.read['2026'], 20)
  s = setValue(s, NOW, { id: 'read', day: TODAY, value: 5 })
  assert.equal(s.book.read['2026'], 5)
  assert.equal(tap(s, NOW, 'walk'), s, 'inactive habits ignore taps')
})

test('only today and yesterday can be edited; targets apply from today', () => {
  let s = with_('read')
  assert.equal(setValue(s, NOW, { id: 'read', day: shiftDay(TODAY, -2), value: 5 }), s)
  s = setValue(s, NOW, { id: 'read', day: shiftDay(TODAY, -1), value: 20 })
  s = tap(s, NOW, 'read')
  s = setTarget(s, NOW, { id: 'read', target: 40 })
  assert.deepEqual(s.log[shiftDay(TODAY, -1)].read, [20, 20])
  assert.deepEqual(s.log[TODAY].read, [5, 40])
  assert.equal(setTarget(s, NOW, { id: 'read', target: 9999 }).active[0].target, 300)
  assert.equal(setTarget(s, NOW, { id: 'read', target: 0 }).active[0].target, 5)
})

test('at most five habits; removing keeps history', () => {
  let s = with_(...CATALOG.slice(0, 6).map((h) => h.id))
  assert.equal(s.active.length, MAX_ACTIVE)
  s = tap(s, NOW, 'exercise')
  s = toggleHabit(s, NOW, 'exercise')
  assert.equal(s.active.length, 4)
  s = toggleHabit(s, NOW, 'exercise')
  assert.equal(s.log[TODAY].exercise, 1)
})

test('streaks: today may still be open; best survives the 120-day window', () => {
  let s = done(with_('walk'), 'walk', [1, 2, 3, 5, 6, 7, 8, 9])
  assert.deepEqual(streaks(s, 'walk', TODAY), { current: 3, best: 5 })
  s = tap(s, NOW, 'walk')
  assert.deepEqual(streaks(s, 'walk', TODAY), { current: 4, best: 5 })
  // A 200-day run, seen from 150 days later: old days are dropped but counted.
  let long = initialState(NOW - 200 * DAY)
  long = toggleHabit(long, NOW, 'walk')
  for (let i = 0; i < 200; i++) {
    long = settle(long, NOW - (200 - i) * DAY)
    long = tap(long, NOW - (200 - i) * DAY, 'walk')
  }
  long = settle(long, NOW)
  assert.ok(Object.keys(long.log).every((d) => d >= shiftDay(TODAY, 1 - HISTORY_DAYS)))
  assert.equal(long.from, shiftDay(TODAY, 1 - HISTORY_DAYS))
  assert.deepEqual(streaks(long, 'walk', TODAY), { current: 200, best: 200 })
  // A gap after the dropped days breaks the carried run but keeps the best.
  let gap = initialState(NOW - 300 * DAY)
  gap = toggleHabit(gap, NOW, 'walk')
  for (let i = 0; i < 50; i++) gap = tap(settle(gap, NOW - (300 - i) * DAY), NOW - (300 - i) * DAY, 'walk')
  gap = settle(gap, NOW)
  assert.deepEqual(streaks(gap, 'walk', TODAY), { current: 0, best: 50 })
})

test('count habits are done at the target of their day', () => {
  let s = with_('water')
  s = done(s, 'water', [1], [8, 8])
  s = done(s, 'water', [2], [5, 8])
  assert.equal(streaks(s, 'water', TODAY).current, 1)
  const cells = heatMap(s, 'water', TODAY)
  assert.equal(cells.length, 35)
  assert.equal(cells[0].day, '2026-11-23') // the Monday four weeks before this one
  const today = cells.find((c) => c.today)
  assert.equal(today.day, TODAY)
  assert.ok(cells.filter((c) => c.future).length === 5)
  assert.equal(cells.find((c) => c.day === shiftDay(TODAY, -2)).ratio, 5 / 8)
})

test('week grid and month rate', () => {
  let s = done(with_('walk', 'read'), 'walk', [0, 1, 6, 7, 30])
  const week = weekGrid(s, TODAY)
  assert.equal(week.days[6], TODAY)
  assert.deepEqual(week.rows[0].cells.map((c) => c.done), [true, false, false, false, false, true, true])
  assert.deepEqual([week.done, week.total], [3, 14])
  assert.deepEqual(monthRate(s, 'walk', TODAY), { done: 4, days: 22, percent: 18 })
  s = setValue(s, NOW, { id: 'walk', day: TODAY, value: 0 })
  assert.deepEqual(monthRate(s, 'walk', TODAY), { done: 3, days: 21, percent: 14 })
})

test('saved data: garbage never crashes and bad parts fall back', () => {
  for (const text of ['', 'null', '[]', '{', '"x"', '{"active":5,"log":[]}', JSON.stringify({ log: { bad: 1, '2026-02-31': {} } })]) {
    const s = parseState(text, NOW)
    assert.deepEqual(s.active, [])
    assert.deepEqual(s.log, {})
  }
  const s = parseState(JSON.stringify({
    active: [{ id: 'read', target: 7 }, { id: 'read' }, { id: 'nope' }, { id: 'walk' }],
    log: { [TODAY]: { read: [3, 7], walk: 1, water: 'x', exercise: [1, 2] } },
    reminder: { on: true, hour: 99, minute: 30 },
    book: { goal: -1, pages: 300, done: { 2026: 2, x: 1 }, read: { 2026: 'a' } },
    carry: { walk: 3, nope: 4 },
  }), NOW)
  assert.deepEqual(s.active, [{ id: 'read', target: 7 }, { id: 'walk' }])
  assert.deepEqual(s.log[TODAY], { read: [3, 7], walk: 1 })
  assert.deepEqual(s.reminder, { on: true, hour: 20, minute: 30 })
  assert.deepEqual(s.book, { goal: 12, pages: 300, done: { 2026: 2 }, read: {} })
  assert.deepEqual(s.carry, { walk: 3 })
  // Round trip.
  assert.deepEqual(parseState(JSON.stringify(s), NOW), s)
})

test('reading goal for the year', () => {
  let s = with_('read')
  s = { ...s, book: { ...s.book, read: { 2026: 3560 } } }
  s = setBook(setBook(s, NOW, { finished: 1 }), NOW, { goal: 20, pages: 300 })
  const b = bookSummary(s, NOW)
  assert.equal(b.finished, 1)
  assert.equal(b.average, 10) // 3560 pages in 356 days
  assert.equal(b.needed, Math.ceil((6000 - 3560) / 10))
  assert.equal(b.forecast, 12)
  assert.equal(setBook(s, NOW, { finished: -5 }).book.done['2026'], 0)
  assert.equal(setBook(s, NOW, { goal: 1000 }).book.goal, 100)
})

test('reminder times, chain renewal and the message', () => {
  const times = reminderTimes({ hour: 21, minute: 0 }, NOW)
  assert.equal(times.length, 14)
  assert.equal(times[0] * 1000, new Date(2026, 11, 22, 21, 0).getTime())
  assert.equal(times[13] * 1000, new Date(2027, 0, 4, 21, 0).getTime())
  assert.equal(reminderTimes({ hour: 19, minute: 40 }, NOW)[0] * 1000, new Date(2026, 11, 23, 19, 40).getTime())
  assert.equal(laterTime(times[0], 14), times[13] + 86400)
  assert.deepEqual(parseParam('123,14'), { time: 123, days: 14 })
  assert.deepEqual(parseParam('junk'), { time: 0, days: 0 })
  let s = with_('read', 'walk')
  assert.deepEqual(messageFor(s, NOW), { title: 'Chưa làm thói quen nào', content: 'Đọc sách 0/20, Đi bộ. Vẫn kịp trước khi hết ngày!' })
  s = tap(s, NOW, 'walk')
  assert.equal(messageFor(s, NOW).title, 'Còn 1 thói quen')
  s = setValue(s, NOW, { id: 'read', day: TODAY, value: 25 })
  assert.equal(messageFor(s, NOW), null)
  assert.equal(messageFor(initialState(NOW), NOW), null)
  assert.deepEqual(setReminder(s, NOW, { hour: 24, minute: -5 }).reminder, { on: false, hour: 0, minute: 55 })
})
