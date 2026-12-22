import test from 'node:test'
import assert from 'node:assert/strict'
import { julianDay, toLunar } from '../utils/calendar.js'
import { callLine, callStatus, dueCalls, MAX_CALLS, parseCalls, recordCall } from '../utils/calls.js'
import { parseMine } from '../utils/events.js'
import {
  cleanItems, eventItems, MAX_ITEMS, parsePrep, parseTicks, PREP, prepText, reminderText, toggleItem, toggleTick,
} from '../utils/prep.js'
import { MAX_ALARMS, parseSettings, planReminders } from '../utils/reminders.js'
import { checklistsOn, todoLists } from '../utils/todo.js'

// Draw every widget at once, so tests can look at all swipe screens right away.
globalThis.drawAtOnce = true

const TODAY = julianDay(21, 12, 2026) // lunar 13/11, rằm is 23/12
const lists = (d, m, y, mine = [], prep = parsePrep('')) => {
  const jd = julianDay(d, m, y)
  return checklistsOn(jd, toLunar(jd), mine, prep)
}

test('checklists: defaults, own lists and bad saved data', () => {
  assert.deepEqual(parsePrep(''), { first: [0, 1, 2], full: [0, 1, 2] })
  for (const text of ['{', 'null', '{"v":2,"first":[]}', '{"v":1,"first":[99],"full":"x"}']) {
    assert.deepEqual(parsePrep(text), { first: [0, 1, 2], full: [0, 1, 2] }, text)
  }
  assert.deepEqual(parsePrep(prepText({ first: [], full: [4, 5] })), { first: [], full: [4, 5] }) // empty is a choice
  assert.equal(cleanItems([1, 1]), null)
  assert.equal(cleanItems(Array.from({ length: MAX_ITEMS + 1 }, (_, i) => i)), null)
  assert.ok(PREP.every((name) => name.length <= 20))

  assert.deepEqual(eventItems({ type: 1 }).map((i) => PREP[i]), ['Mua quà', 'Mua bánh kem', 'Gọi điện chúc'])
  assert.deepEqual(eventItems({ type: 0, items: [] }), [])
  assert.deepEqual(eventItems({ type: 4 }), [])
  // 3.0 data has no items; a broken list falls back to the default, the event is kept.
  assert.deepEqual(parseMine(JSON.stringify([{ type: 0, who: 1, day: 3, month: 4, items: [3, 1] }, { type: 0, who: 1, day: 3, month: 4, items: 'x' }])),
    [{ type: 0, who: 1, day: 3, month: 4, items: [3, 1] }, { type: 0, who: 1, day: 3, month: 4 }])

  assert.deepEqual(toggleItem([0, 2], 1), [0, 1, 2])
  assert.deepEqual(toggleItem([0, 1, 2], 1), [0, 2])
  const full = Array.from({ length: MAX_ITEMS }, (_, i) => i)
  assert.equal(toggleItem(full, 20), full) // the same list: nothing changed
})

test('which days have a checklist', () => {
  assert.deepEqual(lists(23, 12, 2026).map((l) => [l.key, l.name]), [[`${julianDay(23, 12, 2026)}:r`, 'Rằm tháng 11']])
  assert.deepEqual(lists(6, 2, 2027).map((l) => l.name), ['Mùng 1 tháng Giêng'])
  assert.deepEqual(lists(25, 7, 2025).map((l) => l.name), ['Mùng 1 tháng 6 nhuận']) // incense every month, leap too
  assert.deepEqual(lists(22, 12, 2026), [])
  assert.deepEqual(lists(23, 12, 2026, [], { first: [], full: [] }), [])
  // Day 30 in a 29-day month, like the reminders; an event without items has no list.
  const mine = [{ type: 0, who: 5, day: 30, month: 12 }, { type: 4, who: 0, day: 30, month: 12 }]
  assert.deepEqual(lists(5, 2, 2027, mine).map((l) => [l.name, l.items.length]), [['Giỗ bố', 5]])
  const two = lists(23, 12, 2026, [{ type: 1, who: 6, day: 15, month: 11 }])
  assert.deepEqual(two.map((l) => l.name), ['Rằm tháng 11', 'Sinh nhật mẹ'])
})

test('ticks belong to one occurrence and old ones are dropped', () => {
  const key = `${julianDay(23, 12, 2026)}:r`
  let ticks = toggleTick({ '2461000:r': [1] }, key, 0, TODAY)
  assert.deepEqual(ticks, { [key]: [0] })
  ticks = toggleTick(ticks, key, 2, TODAY)
  assert.deepEqual(parseTicks(JSON.stringify({ v: 1, ticks })), { [key]: [0, 2] })
  assert.deepEqual(toggleTick(ticks, key, 0, TODAY), { [key]: [2] })
  for (const text of ['', '[]', '{"v":1,"ticks":{"x":[1],"5:r":[99]}}']) assert.deepEqual(parseTicks(text), {})

  // Tomorrow's rằm shows today; next month's rằm starts empty again.
  const [list] = todoLists(julianDay(22, 12, 2026), [], parsePrep(''), ticks)
  assert.deepEqual([list.when, list.left], [1, [1]])
  const next = julianDay(22, 1, 2027) // rằm tháng Chạp
  assert.deepEqual(todoLists(next - 1, [], parsePrep(''), ticks)[0].left, [0, 1, 2])
})

test('reminder words leave out what is ticked', () => {
  const note = { head: 'Ngày mai 23/12', parts: [{ name: 'Rằm tháng 11', key: 'k', items: [0, 1, 2] }, { name: 'Giáng sinh' }], calls: '', tail: false }
  assert.equal(reminderText(note, {}), 'Ngày mai 23/12: Rằm tháng 11 (Mua hoa, Mua hoa quả, Thắp hương), Giáng sinh')
  assert.equal(reminderText(note, { k: [0, 2] }), 'Ngày mai 23/12: Rằm tháng 11 (Mua hoa quả), Giáng sinh')
  assert.equal(reminderText({ ...note, tail: true }, { k: [0, 1, 2] }),
    'Ngày mai 23/12: Rằm tháng 11, Giáng sinh. Mở app Lịch Âm để đặt lịch nhắc tiếp.')
  assert.equal(reminderText({ head: '', parts: [], calls: 'Gọi về nhà: Mẹ', tail: false }, {}), 'Gọi về nhà: Mẹ')
})

test('calls: saved data, status, record and undo', () => {
  for (const text of ['', '[]', '{"v":1,"people":[null,{"who":99,"every":7,"last":null},{"who":1,"every":5,"last":null}]}']) {
    assert.deepEqual(parseCalls(text), [])
  }
  const many = Array(9).fill({ who: 1, every: 7, last: TODAY, prev: 'x' })
  assert.equal(parseCalls(JSON.stringify({ v: 1, people: many })).length, MAX_CALLS)
  assert.equal(parseCalls(JSON.stringify({ v: 1, people: many }))[0].prev, null)

  const mom = { who: 2, every: 7, last: TODAY - 9, prev: null }
  assert.deepEqual(callStatus(mom, TODAY), { state: 'late', since: 9, late: 2, due: TODAY - 2 })
  assert.equal(callStatus({ ...mom, last: TODAY - 7 }, TODAY).state, 'due')
  assert.equal(callStatus({ ...mom, last: TODAY - 6 }, TODAY).state, 'ok')
  assert.equal(callStatus({ ...mom, last: null }, TODAY).state, 'never')
  assert.equal(callLine(mom, TODAY), '9 ngày · quá 2')
  assert.equal(callLine({ ...mom, last: TODAY }, TODAY), 'hôm nay · mỗi 7')
  assert.equal(callLine({ ...mom, last: TODAY - 1 }, TODAY), 'hôm qua · mỗi 7')

  const called = recordCall([mom], 0, TODAY)
  assert.deepEqual(called[0], { ...mom, last: TODAY, prev: TODAY - 9 })
  assert.deepEqual(recordCall(called, 0, TODAY)[0], mom) // the second tap takes it back

  const people = [{ ...mom, last: null }, { ...mom, last: TODAY - 3 }, mom, { ...mom, every: 3, last: TODAY - 3 }]
  assert.deepEqual(dueCalls(people, TODAY).map((c) => c.index), [2, 3, 0])
})

const NOW = new Date(2026, 11, 21, 8).getTime()
const at = ({ time }) => {
  const d = new Date(time * 1000)
  return `${d.getDate()}/${d.getMonth() + 1} ${d.getHours()}:00`
}

test('call reminders share the alarm budget and the times of the others', () => {
  const people = [
    { who: 2, every: 7, last: TODAY - 9, prev: null }, // late: this evening
    { who: 1, every: 7, last: TODAY - 5, prev: null }, // due 23/12
    { who: 3, every: 30, last: null, prev: null }, // never: this evening
  ]
  const settings = { ...parseSettings(''), calls: 1, full: 1 }
  const plan = planReminders(TODAY, NOW, settings, [], { prep: parsePrep(''), people })
  assert.equal(at(plan[0]), '21/12 20:00')
  assert.equal(plan[0].text, 'Gọi về nhà: Mẹ (9 ngày), Ông bà')
  // 22/12 evening: the rằm of tomorrow; 23/12 evening: Bố.
  assert.equal(plan[1].text, 'Ngày mai 23/12: Rằm tháng 11 (Mua hoa, Mua hoa quả, Thắp hương)')
  assert.equal(plan[2].text, 'Gọi về nhà: Bố (7 ngày)')

  // At 21:00 the evening is over: tomorrow, together with the rằm.
  const late = planReminders(TODAY, new Date(2026, 11, 21, 21).getTime(), settings, [], { prep: parsePrep(''), people })
  assert.equal(at(late[0]), '22/12 20:00')
  assert.equal(late[0].text, 'Ngày mai 23/12: Rằm tháng 11 (Mua hoa, Mua hoa quả, Thắp hương). Gọi về nhà: Mẹ (10 ngày), Ông bà')
  assert.equal(late[0].note.parts[0].key, `${julianDay(23, 12, 2026)}:r`)

  const morning = planReminders(TODAY, NOW, { ...parseSettings(''), calls: 2 }, [], { people })
  assert.deepEqual(morning.map(at), ['22/12 7:00', '23/12 7:00'])

  const all = { ...parseSettings(''), first: 3, full: 3, holiday: 3, mine: 3, calls: 1 }
  const full = planReminders(TODAY, NOW, all, [], { prep: parsePrep(''), people })
  assert.equal(full.length, MAX_ALARMS)
  assert.ok(full.some((r) => r.text.includes('Gọi về nhà: Bố')))
})
