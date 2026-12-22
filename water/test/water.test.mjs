import test from 'node:test'
import assert from 'node:assert/strict'
import {
  addGlass, dayInfo, HISTORY_DAYS, initialState, lastDays, MAX_ALARMS, MAX_LOGS, MIN, parseState, planReminders,
  reminderFor, setConfig, stepConfig, streak, undo,
} from '../utils/water.js'

const at = (h, m, day = 22) => new Date(2026, 11, day, h, m).getTime()
const T0 = at(7, 0)
const clock = (ms) => `${new Date(ms).getDate()} ${new Date(ms).getHours()}:${String(new Date(ms).getMinutes()).padStart(2, '0')}`
const today = (s, now = T0) => dayInfo(s, '2026-12-22')
const reminding = (s = initialState(T0)) => setConfig(s, T0, { remind: true })

test('glasses add up, undo removes the latest one', () => {
  let s = addGlass(initialState(T0), at(9, 0))
  s = addGlass(s, at(10, 0), 500)
  s = addGlass(s, at(8, 0)) // a clock set back still lands in order
  assert.deepEqual(today(s).logs, [[480, 250], [540, 250], [600, 500]])
  assert.deepEqual([today(s).ml, today(s).count, today(s).reached], [1000, 3, false])
  s = undo(s, at(11, 0))
  assert.equal(today(s).ml, 500)
  s = undo(undo(s, at(11, 0)), at(11, 0))
  assert.deepEqual(s.days, {})
  assert.equal(undo(s, at(11, 0)), s)
  for (let i = 0; i < MAX_LOGS + 5; i++) s = addGlass(s, at(12, 0))
  assert.equal(today(s).count, MAX_LOGS)
})

test('the glass size and goal are settings; past days keep their goal', () => {
  let s = addGlass(initialState(T0), at(9, 0, 21))
  s = setConfig(s, at(9, 0), { glass: 350 })
  s = addGlass(s, at(9, 0))
  assert.deepEqual(today(s).logs, [[540, 350]])
  s = stepConfig(s, at(9, 0), { key: 'goal', by: 2 })
  assert.equal(s.cfg.goal, 2500)
  assert.deepEqual([today(s).goal, dayInfo(s, '2026-12-21').goal], [2500, 2000])
  assert.equal(stepConfig(s, T0, { key: 'goal', by: 100 }).cfg.goal, 5000)
  assert.equal(setConfig(s, T0, { glass: 333, every: 7 }).cfg.glass, 350)
})

test('bad or old saved data opens as something sensible', () => {
  for (const text of ['', 'nope', 'null', '[]', '{"v":2}']) assert.deepEqual(parseState(text, T0), initialState(T0))
  const s = parseState(JSON.stringify({
    v: 1,
    cfg: { goal: 'x', glass: 500, remind: 1, every: 60, from: 481 },
    days: { '2026-12-22': { goal: 3000, logs: [[600, 250], 'x', [2000, 1], [540, 99999], [500, 150]] }, bad: { logs: [] }, '2026-12-21': {} },
    carry: { before: 5 },
  }), T0)
  assert.deepEqual(s.cfg, { goal: 2000, glass: 500, remind: false, every: 60, from: 480, to: 1320 })
  assert.deepEqual(s.days, { '2026-12-22': { goal: 3000, logs: [[500, 150], [600, 250]] } })
  assert.deepEqual(s.carry, initialState(T0).carry)
  assert.deepEqual(parseState(JSON.stringify(s), T0), s)
})

test(`history keeps ${HISTORY_DAYS} days, the streak can be longer`, () => {
  let s = initialState(at(9, 0, 1 - 120))
  for (let d = -119; d <= 22; d++) {
    if (d === -100) continue // a missed day
    for (let n = 0; n < 8; n++) s = addGlass(s, at(9 + n, 0, d))
  }
  assert.equal(Object.keys(s.days).length, HISTORY_DAYS)
  assert.equal(streak(s, at(20, 0)), 22 + 100)
  // Today not done yet does not break it, a missed day does.
  const partly = undo(s, at(20, 0))
  assert.equal(streak(partly, at(20, 0)), 22 + 99)
  assert.equal(streak(s, at(9, 0, 24)), 0)
  assert.deepEqual(lastDays(s, at(9, 0), 7).map((d) => d.ml), Array(7).fill(2000))
})

test('reminders: every N minutes after the last glass, in waking hours only', () => {
  assert.deepEqual(planReminders(initialState(T0), T0), [])
  let s = addGlass(reminding(), at(9, 0))
  const plan = planReminders(s, at(9, 0))
  assert.equal(plan.length, MAX_ALARMS)
  assert.deepEqual(plan.map(clock), [
    '22 10:30', '22 12:00', '22 13:30', '22 15:00', '22 16:30', '22 18:00', '22 19:30', '22 21:00', '23 9:30', '23 11:00',
  ])
  // Planned again later, the same chain continues.
  assert.deepEqual(planReminders(s, at(12, 30)), [...plan.slice(2), at(12, 30, 23), at(14, 0, 23)])
  // Turned on with no glass: counted from that moment.
  assert.deepEqual(planReminders(reminding(), T0).slice(0, 2).map(clock), ['22 8:30', '22 10:00'])
  // Goal reached: nothing more today.
  for (let n = 0; n < 7; n++) s = addGlass(s, at(10 + n, 0))
  assert.deepEqual(planReminders(s, at(16, 0)).slice(0, 2).map(clock), ['23 9:30', '23 11:00'])
  // Hours and interval follow the settings.
  s = setConfig(addGlass(reminding(), at(6, 0)), T0, { every: 120, from: 600, to: 1440 })
  assert.deepEqual(planReminders(s, T0).slice(0, 7).map(clock), ['22 12:00', '22 14:00', '22 16:00', '22 18:00', '22 20:00', '22 22:00', '23 12:00'])
})

test('a glass long ago does not make planning slow or wrong', () => {
  const s = addGlass(setConfig(initialState(at(9, 0, 1)), at(9, 0, 1), { remind: true }), at(9, 0, 1))
  assert.deepEqual(planReminders(s, T0).slice(0, 1).map(clock), ['22 9:30'])
})

test('a ringing reminder stays quiet when not needed', () => {
  const s = addGlass(reminding(), at(9, 0))
  assert.equal(reminderFor(s, at(10, 0)), null)
  const r = reminderFor(s, at(10, 30))
  assert.equal(r.title, 'Uống 250 ml nước nhé')
  assert.equal(r.content, 'Đã 1 giờ 30 phút chưa uống. Hôm nay 250/2000 ml.')
  assert.match(reminderFor(reminding(), at(9, 30)).content, /chưa uống cốc nào/)
  assert.equal(reminderFor(s, at(22, 30)), null)
  assert.equal(reminderFor(setConfig(s, T0, { remind: false }), at(10, 30)), null)
  let done = s
  for (let n = 0; n < 7; n++) done = addGlass(done, at(9, 1))
  assert.equal(reminderFor(done, at(12, 0)), null)
  assert.equal(MIN, 60000)
})
