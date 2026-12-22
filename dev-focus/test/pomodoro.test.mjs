import test from 'node:test'
import assert from 'node:assert/strict'
import {
  alarmsFor, CHAIN, extend, initialState, LIMITS, messageFor, MIN, parseState, pause, progress, resume,
  secondsLeft, setConfig, setLabel, settle, skip, start, stepConfig, stop,
} from '../utils/pomodoro.js'
import { currentStreak, dayStats, HISTORY_DAYS, lastDays, recordSession, shiftDay, totals } from '../utils/stats.js'

const at = (h, m, day = 21) => new Date(2026, 11, day, h, m).getTime()
const T0 = at(9, 0)
const HOUR = 60 * MIN
const begin = (patch = {}, now = T0) => start(setConfig(initialState(now), now, patch), now)
const count = (s, day = '2026-12-21') => dayStats(s.days, day).count
const brief = (s) => [s.phase, s.status, s.cycle]
const AUTO = { autoWork: true }

test('work rolls into the break, the break waits for the user', () => {
  const s = begin()
  assert.equal(secondsLeft(s, T0), 3000)
  assert.equal(settle(s, s.end - 1), s)
  const b = settle(s, s.end)
  assert.deepEqual([...brief(b), b.end, count(b)], ['break', 'running', 1, s.end + 10 * MIN, 1])
  assert.deepEqual([...brief(settle(b, b.end)), count(b)], ['work', 'idle', 1, 1])
  assert.equal(start(s, T0 + MIN), s)
})

test('without auto-start the break waits', () => {
  const s = begin({ autoBreak: false })
  const idle = settle(s, T0 + 3 * HOUR)
  assert.deepEqual([...brief(idle), count(idle)], ['break', 'idle', 1, 1])
  assert.equal(alarmsFor(s).length, 1)
  assert.equal(start(idle, T0 + 3 * HOUR).end, T0 + 3 * HOUR + 10 * MIN)
  assert.deepEqual(brief(skip(idle, T0 + 3 * HOUR)), ['work', 'idle', 1])
})

test('a long break comes after every N sessions and starts a new cycle', () => {
  let s = begin({ ...AUTO, every: 2 })
  const seen = []
  for (let i = 0; i < 5; i++) {
    seen.push(s.phase)
    s = settle(s, s.end)
  }
  assert.deepEqual(seen, ['work', 'break', 'work', 'long', 'work'])
  assert.equal(s.cycle, 1)
  assert.equal(count(s), 3)
})

test('an auto chain catches up after hours closed and stops where its alarms stop', () => {
  const s = begin(AUTO)
  const alarms = alarmsFor(s)
  assert.equal(alarms.length, CHAIN + 1)
  // 50 + 10, three times, then 50 + 20: the fourth break is long.
  const mid = settle(s, T0 + 4 * HOUR + 15 * MIN)
  assert.deepEqual([...brief(mid), secondsLeft(mid, T0 + 4 * HOUR + 15 * MIN)], ['work', 'running', 0, 45 * 60])
  assert.equal(count(mid), 4)
  const late = settle(s, at(23, 0))
  assert.deepEqual([late.status, late.phase, count(late)], ['idle', 'work', (CHAIN + 1) / 2])
  assert.equal(late.at, alarms[CHAIN].time * 1000)
  // Settling in small steps gives the same result as all at once.
  let step = s
  for (let now = T0; now <= at(23, 0); now += 7 * MIN) step = settle(step, now)
  assert.deepEqual(step, late)
  assert.match(messageFor(alarms[0].param).content, /Nghỉ 10 phút/)
  assert.match(messageFor(alarms[6].param).content, /Nghỉ dài 20 phút/)
  assert.match(messageFor(alarms[1].param).content, /đã bắt đầu/)
  assert.match(messageFor(alarms[CHAIN].param).content, /Mở Dev Focus/)
})

test('alarms are never before the phase end', () => {
  const s = begin({}, T0 + 1)
  assert.ok(alarmsFor(s)[0].time * 1000 >= s.end)
})

test('pause and resume keep the remaining time', () => {
  const p = pause(begin(), T0 + 20 * MIN)
  assert.equal(p.left, 30 * MIN)
  assert.deepEqual(alarmsFor(p), [])
  assert.equal(settle(p, T0 + 5 * HOUR), p)
  const r = resume(p, T0 + 5 * HOUR)
  assert.equal(r.end, T0 + 5 * HOUR + 30 * MIN)
  assert.equal(progress(r, T0 + 5 * HOUR), 0.4)
})

test('+5 extends a running phase, its alarms and the counted minutes', () => {
  const s = extend(begin())
  assert.equal(s.end, T0 + 55 * MIN)
  assert.equal(alarmsFor(s)[0].time, (T0 + 55 * MIN) / 1000)
  assert.match(messageFor(alarmsFor(s)[0].param).title, /55 phút/)
  assert.equal(dayStats(settle(s, s.end).days, '2026-12-21').minutes, 55)
  const p = pause(s, T0)
  assert.equal(extend(p), p)
})

test('skip and stop never count a session', () => {
  const b = skip(begin(), T0 + MIN)
  assert.deepEqual([...brief(b), count(b)], ['break', 'running', 0, 0])
  assert.deepEqual(brief(skip(b, T0)), ['work', 'idle', 0])
  assert.equal(skip(begin(AUTO), T0).status, 'running')
  assert.deepEqual(brief(skip(pause(begin(), T0), T0)), ['break', 'running', 0])
  const stopped = stop(pause(begin(AUTO), T0), T0)
  assert.deepEqual([...brief(stopped), count(stopped)], ['work', 'idle', 0, 0])
  const idle = initialState(T0)
  assert.equal(skip(idle, T0), idle)
})

test('settings and presets do not touch the current phase', () => {
  for (const s of [begin(), pause(begin(), T0 + 20 * MIN)]) {
    const now = T0 + 20 * MIN
    const changed = setConfig(s, now, { work: 25, break: 5, long: 15 })
    assert.deepEqual([secondsLeft(changed, now), progress(changed, now)], [1800, 0.4])
  }
  const next = settle(setConfig(begin(), T0, { break: 5, work: 25 }), T0 + 51 * MIN)
  assert.equal(secondsLeft(next, T0 + 51 * MIN), 4 * 60)
  // Fewer sessions per cycle than already done: the next one leads to a long break.
  const shorter = settle(start(setConfig({ ...initialState(T0), cycle: 3 }, T0, { every: 2 }), T0), T0 + 50 * MIN)
  assert.equal(shorter.phase, 'long')
})

test('steppers stay in range', () => {
  let s = initialState(T0)
  for (let i = 0; i < 40; i++) s = stepConfig(s, T0, { key: 'work', by: 1 })
  assert.equal(s.cfg.work, LIMITS.work.max)
  for (let i = 0; i < 40; i++) s = stepConfig(s, T0, { key: 'work', by: -1 })
  assert.equal(s.cfg.work, LIMITS.work.min)
})

test('a session counts for the day it ended', () => {
  const across = settle(begin({}, at(23, 30)), at(8, 0, 22))
  assert.deepEqual([count(across), count(across, '2026-12-22')], [0, 1])
  const before = settle(begin({}, at(23, 0)), at(0, 10, 22))
  assert.deepEqual([count(before), count(before, '2026-12-22')], [1, 0])
  const chain = settle(begin(AUTO, at(22, 0)), at(9, 0, 22))
  assert.deepEqual([count(chain), count(chain, '2026-12-22')], [2, 4])
  assert.deepEqual(chain.streak, { last: '2026-12-22', run: 2, best: 2 })
})

test('an unfinished cycle does not carry over to the next day, a paused phase does', () => {
  const done = settle(begin(), at(12, 0))
  assert.equal(settle(done, at(23, 59)).cycle, 1)
  assert.equal(settle(done, at(0, 0, 22)).cycle, 0)
  const wait = settle(begin({ autoBreak: false }), at(8, 0, 22))
  assert.deepEqual(brief(wait), ['work', 'idle', 0])
  const p = pause(begin(), T0 + MIN)
  assert.equal(settle(p, at(8, 0, 22)), p)
})

test('stats split by label', () => {
  let s = settle(setLabel(begin(), T0, 2), T0 + HOUR)
  s = settle(extend(start(setLabel(s, T0, 1), T0 + HOUR)), T0 + 3 * HOUR)
  const day = dayStats(s.days, '2026-12-21')
  assert.deepEqual([day.count, day.minutes], [2, 105])
  assert.deepEqual(day.labels, [{ label: 1, count: 1, minutes: 55 }, { label: 2, count: 1, minutes: 50 }])
  assert.deepEqual(day.sessions, [[590, 50, 2], [655, 55, 1]])
})

test('streaks: gaps, today still empty, longer than the history, clock set back', () => {
  let s = initialState(T0)
  assert.equal(currentStreak(s.streak, '2026-12-21'), 0)
  const add = (day) => { s = recordSession(s, new Date(2026, 0, day, 10).getTime(), 25, 0) }
  for (let day = 1; day <= 100; day++) add(day)
  add(100)
  assert.deepEqual([s.streak.run, s.streak.best, Object.keys(s.days).length], [100, 100, HISTORY_DAYS])
  const last = s.streak.last
  assert.equal(currentStreak(s.streak, shiftDay(last, 1)), 100)
  assert.equal(currentStreak(s.streak, shiftDay(last, 2)), 0)
  add(102)
  assert.deepEqual([s.streak.run, s.streak.best], [1, 100])
  add(101)
  assert.equal(s.streak.last, shiftDay(last, 2))
})

test('30 days cross month and year ends and leave older days out', () => {
  let s = initialState(T0)
  for (const [m, d] of [[11, 6], [11, 7], [11, 31], [12, 5]]) s = recordSession(s, new Date(2026, m, d, 9).getTime(), 50, 0)
  const month = lastDays(s.days, '2027-01-05', 30)
  assert.deepEqual([month[0].day, month[29].day, month.length], ['2026-12-07', '2027-01-05', 30])
  assert.deepEqual(totals(month), { count: 3, minutes: 150 })
})

test('version 1 data is migrated', () => {
  const old = { phase: 'work', status: 'running', end: T0 + 30 * MIN, left: 0, day: '2026-12-21', count: 3 }
  const load = (o, now = T0) => settle(parseState(JSON.stringify(o), now), now)
  const s = load(old)
  assert.deepEqual([s.v, s.phase, s.status, s.end, count(s)], [2, 'work', 'running', old.end, 3])
  assert.equal(progress(s, T0), 0.4)
  const later = load(old, T0 + 2 * HOUR)
  assert.deepEqual([later.status, count(later), dayStats(later.days, '2026-12-21').minutes], ['idle', 4, 200])
  const paused = load({ ...old, phase: 'break', status: 'paused', end: 0, left: 4 * MIN })
  assert.deepEqual([paused.phase, secondsLeft(paused, T0)], ['break', 240])
  // Version 1 wrote days without padding.
  const january = load({ phase: 'work', status: 'idle', end: 0, left: 0, day: '2026-1-5', count: 2 })
  assert.equal(count(january, '2026-01-05'), 2)
  assert.deepEqual(load({ ...old, status: 'idle', count: 0 }).days, {})
})

test('saved state survives a round trip; bad data starts fresh; bad settings are repaired', () => {
  const s = settle(begin(AUTO), T0 + HOUR)
  assert.deepEqual(parseState(JSON.stringify(s), T0), s)
  for (const bad of ['', undefined, '{', 'null', '{}', '{"phase":"x","status":"idle"}', '{"v":2,"phase":"work","status":"running"}']) {
    assert.deepEqual(parseState(bad, T0), initialState(T0))
  }
  const odd = parseState(JSON.stringify({ ...s, cfg: { work: 9999, break: 'x', autoWork: 1 } }), T0)
  assert.deepEqual([odd.cfg.work, odd.cfg.break, odd.cfg.autoWork], [120, 10, false])
})

test('messages, including alarms still set by version 1', () => {
  assert.deepEqual(messageFor('work'), {
    title: 'Xong 50 phút', content: 'Đứng dậy, vươn vai, uống nước. Nghỉ 10 phút.', vibrate: 5,
  })
  assert.equal(messageFor('break').title, 'Hết giờ nghỉ')
  assert.equal(messageFor('work,25,break,5,0,3').vibrate, 3)
  assert.match(messageFor('work,25,break,5,0,3').content, /Mở Dev Focus/)
})

// ---- 3.1 ----
import { begin as walk, isDone, nextStep, pickRoutine, ROUTINES, routineSeconds, secondsLeft as stepLeft, sessionAt } from '../utils/exercise.js'
import { breakMove, doneMove, eyeTimeFor, moveCounts, toggleArea } from '../utils/pomodoro.js'

test('routines: 3-5 steps of 20-40 s, about 2 minutes, short instructions', () => {
  assert.ok(ROUTINES.length >= 6)
  ROUTINES.forEach((r, id) => {
    assert.ok(r.steps.length >= 3 && r.steps.length <= 5, r.name)
    assert.ok(r.steps.every(([t, sec]) => sec >= 20 && sec <= 40 && t.length <= 52), r.name)
    assert.equal(routineSeconds(id), 120)
  })
})

test('breaks rotate through the chosen areas, every break gets the next one', () => {
  assert.deepEqual([pickRoutine(63, -1), pickRoutine(63, 0), pickRoutine(63, 5)], [0, 1, 0])
  assert.deepEqual([pickRoutine(0b010100, 2), pickRoutine(0b010100, 4), pickRoutine(0b010100, 99)], [4, 2, 2])
  let s = begin({ ...AUTO })
  const seen = []
  for (let i = 0; i < 16; i++) {
    if (s.phase !== 'work') seen.push(breakMove(s))
    s = settle(s, s.end)
  }
  assert.deepEqual(seen, [0, 1, 2, 3, 4, 5, 0, 1].slice(0, seen.length))
  const off = settle(begin({ move: false }), T0 + 50 * MIN)
  assert.deepEqual([off.phase, breakMove(off)], ['break', -1])
  assert.equal(toggleArea(setConfig(initialState(T0), T0, { areas: 1 }), T0, 0).cfg.areas, 1)
  assert.equal(toggleArea(initialState(T0), T0, 2).cfg.areas, 0b111011)
})

test('the work end notification names the exercise of the coming break', () => {
  const [work, rest] = alarmsFor(begin({ autoBreak: false }))
  assert.equal(rest, undefined)
  assert.equal(work.param.split(',')[6], '0')
  assert.equal(messageFor(work.param).content, 'Mở Dev Focus để nghỉ 10 phút và tập cổ 2 phút.')
  assert.equal(messageFor(alarmsFor(begin())[0].param).content, 'Nghỉ 10 phút. Mở Dev Focus để tập cổ 2 phút.')
  assert.equal(alarmsFor(begin())[1].param.split(',')[6], '-1')
  assert.match(messageFor(alarmsFor(begin({ move: false }))[0].param).content, /^Đứng dậy/)
})

test('a walk through a routine: auto steps, next, done', () => {
  let w = walk(0, T0)
  assert.equal(stepLeft(w, T0 + 1), 30)
  assert.equal(sessionAt(w, T0 + 29999), w)
  w = sessionAt(w, T0 + 65000)
  assert.deepEqual([w.step, stepLeft(w, T0 + 65000)], [2, 25])
  w = nextStep(nextStep(w, T0 + 70000), T0 + 70000)
  assert.ok(isDone(w))
  assert.equal(nextStep(w, T0), w)
  assert.equal(sessionAt(walk(1, T0), T0 + 3600000).step, 4)
})

test('exercises count once per break, by day and calendar week', () => {
  let s = doneMove(initialState(T0), at(10, 0, 20), 1) // Sunday
  s = doneMove(s, at(10, 0, 20), 1)
  s = doneMove(s, at(10, 0), 2) // Monday
  s = doneMove(s, at(11, 0, 22), 3)
  assert.deepEqual(moveCounts(s, at(12, 0, 22)), { today: 1, week: 2 })
  assert.deepEqual(moveCounts(s, at(12, 0, 20)), { today: 1, week: 1 })
  for (let d = 0; d < 30; d++) s = doneMove(s, at(9, 0, 23 + d), 10 + d)
  assert.equal(Object.keys(s.moves).length, 14)
})

test('20-20-20 times: in running work only, every 20 minutes of work, along the auto chain', () => {
  assert.equal(eyeTimeFor(begin(), T0), 0)
  const s = begin({ eye: true })
  assert.deepEqual([eyeTimeFor(s, T0), eyeTimeFor(s, T0 + 20 * MIN), eyeTimeFor(s, T0 + 45 * MIN)], [T0 + 20 * MIN, T0 + 40 * MIN, 0])
  assert.equal(eyeTimeFor(pause(s, T0 + MIN), T0 + MIN), 0)
  const r = resume(pause(s, T0 + 15 * MIN), T0 + HOUR)
  assert.equal(eyeTimeFor(r, T0 + HOUR), T0 + HOUR + 5 * MIN)
  // The last minute of work belongs to its end notification.
  const short = begin({ eye: true, work: 40 })
  assert.equal(eyeTimeFor(short, T0 + 21 * MIN), 0)
  const chain = begin({ eye: true, autoWork: true })
  assert.equal(eyeTimeFor(chain, T0 + 45 * MIN), T0 + 80 * MIN)
  const late = alarmsFor(chain).at(-1).time * 1000
  assert.equal(eyeTimeFor(chain, late), 0)
})

test('3.1 fields: missing or damaged ones are repaired', () => {
  const s = parseState(JSON.stringify({ ...begin(), moves: { a: 'x', '2026-12-21': 2 }, routine: 'x', breakNo: -1, moved: 1.5 }), T0)
  assert.deepEqual([s.moves, s.routine, s.breakNo, s.moved], [{ '2026-12-21': 2 }, -1, 0, -1])
  const old = parseState(JSON.stringify({ ...begin(), cfg: { work: 25 } }), T0)
  assert.deepEqual([old.cfg.move, old.cfg.eye, old.cfg.areas, old.routine], [true, false, 63, -1])
})
