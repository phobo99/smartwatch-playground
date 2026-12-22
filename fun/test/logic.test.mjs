// The pure logic: dates, pickers, quiz and saved data.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  addItem, defaultItems, MAX_COUNTDOWNS, missingBuiltIns, nameOf, nearest, newDraft, parseItems, removeItem, sorted,
  stepDate, targetOf, tetDate, timeLeft,
} from '../utils/countdown.js'
import { answer, choicesOf, dayKey, emptyQuiz, parseQuiz, quizOfDay, shiftDay, stateOf, streakOf } from '../utils/quiz.js'
import { QUESTIONS } from '../utils/questions.js'
import { activeDishes, createShake, DISHES, pickDish, roll, stepCount, stepRange, stepTo, toggleDish } from '../utils/random.js'
import { parse } from '../utils/state.js'

const at = (y, m, d, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime()
const ymd = (ms) => dayKey(ms)
const seq = (...values) => { let i = 0; return () => values[i++ % values.length] }

test('Tết dates come from the Vietnamese lunar calendar', () => {
  assert.deepEqual(tetDate(2026), { y: 2026, m: 2, d: 17 })
  assert.deepEqual(tetDate(2027), { y: 2027, m: 2, d: 6 })
  assert.deepEqual(tetDate(2030), { y: 2030, m: 2, d: 2 }) // a day before China's
  const tet = { kind: 'tet' }
  assert.equal(ymd(targetOf(tet, at(2026, 12, 22, 15))), '2027-02-06')
  assert.equal(nameOf(tet, at(2026, 12, 22)), 'Tết Đinh Mùi')
  assert.equal(nameOf(tet, at(2026, 1, 2)), 'Tết Bính Ngọ')
  // On Tết itself it is today; the day after, next year's.
  assert.ok(timeLeft(tet, at(2027, 2, 6, 9)).today)
  assert.equal(ymd(targetOf(tet, at(2027, 2, 7))), '2028-01-26')
})

test('holidays roll over to next year; time left is split into days and hours', () => {
  const now = at(2026, 12, 22, 15, 20)
  const left = timeLeft({ kind: 'xmas' }, now)
  assert.deepEqual([left.days, left.hours, left.minutes, left.today, left.past], [2, 8, 40, false, false])
  assert.equal(ymd(targetOf({ kind: 'xmas' }, at(2026, 12, 26))), '2027-12-25')
  assert.ok(timeLeft({ kind: 'newyear' }, at(2027, 1, 1, 23, 59)).today)
  assert.equal(ymd(targetOf({ kind: 'newyear' }, at(2027, 1, 2))), '2028-01-01')
})

test('custom dates: once or every year, with 29/2 in other years', () => {
  const now = at(2026, 12, 22, 10)
  const once = { kind: 'custom', name: 'Thi', y: 2026, m: 11, d: 2 }
  assert.deepEqual([timeLeft(once, now).past, timeLeft(once, now).ago], [true, 50])
  const birthday = { ...once, name: 'Sinh nhật', y: 2024, m: 2, d: 29, yearly: true }
  assert.equal(ymd(targetOf(birthday, now)), '2027-02-28')
  assert.equal(ymd(targetOf(birthday, at(2028, 1, 1))), '2028-02-29')
})

test('sorting, nearest, adding and removing', () => {
  const now = at(2026, 12, 22, 10)
  let items = defaultItems()
  items = addItem(items, { name: 'Thi', y: 2026, m: 11, d: 2 })
  items = addItem(items, { name: 'Chuyến đi', y: 2026, m: 12, d: 23 })
  assert.deepEqual(sorted(items, now).map((i) => i.name || i.kind), ['Chuyến đi', 'xmas', 'newyear', 'tet', 'Thi'])
  assert.equal(nearest(items, now).name, 'Chuyến đi')
  assert.equal(nearest([items[3]], now), null) // only past ones
  assert.equal(addItem(items, { kind: 'tet' }), items) // no second Tết
  items = removeItem(items, 1)
  assert.deepEqual(missingBuiltIns(items), ['tet'])
  items = addItem(items, { kind: 'tet' })
  assert.equal(items.at(-1).id, 6)
  while (items.length < MAX_COUNTDOWNS) items = addItem(items, { name: 'Thi', y: 2027, m: 1, d: 1 })
  assert.equal(addItem(items, { name: 'Thi', y: 2027, m: 1, d: 1 }), items)
})

test('date steppers wrap and keep the day valid', () => {
  const now = at(2026, 12, 22)
  const draft = newDraft('Sinh nhật', now)
  assert.deepEqual(draft, { name: 'Sinh nhật', y: 2026, m: 12, d: 29, yearly: true })
  assert.equal(newDraft('Thi', now).yearly, false)
  assert.deepEqual(stepDate({ ...draft, m: 1, d: 31 }, 'm', 1, now), { ...draft, m: 2, d: 28 })
  assert.equal(stepDate(draft, 'm', 1, now).m, 1)
  assert.equal(stepDate({ ...draft, d: 1 }, 'd', -1, now).d, 31)
  assert.equal(stepDate(draft, 'y', -1, now).y, 2026)
  assert.equal(stepDate({ ...draft, y: 2036 }, 'y', 1, now).y, 2036)
})

test('broken saved countdowns are dropped, missing ones get defaults', () => {
  assert.deepEqual(parseItems(undefined), defaultItems())
  const items = parseItems([{ id: 1, kind: 'tet' }, { id: 1, kind: 'xmas' }, { id: 2, kind: 'tet' }, null, 'x',
    { id: 3, kind: 'custom', name: 'A', y: 2027, m: 13, d: 1 }, { id: 4, kind: 'custom', name: 'B', y: 2027, m: 1, d: 5 }])
  assert.deepEqual(items.map((i) => i.id), [1, 4])
})

test('pickers stay in range and dishes do not repeat', () => {
  assert.equal(roll('people', { people: 8 }, () => 0.999), 8)
  assert.equal(roll('people', { people: 2 }, () => 0), 1)
  assert.equal(roll('coin', {}, () => 0.2), 'heads')
  assert.deepEqual(roll('dice', { dice: 3 }, seq(0, 0.5, 0.9999)), [1, 4, 6])
  assert.equal(roll('number', { range: { from: 5, to: 7 } }, () => 0.9999), 7)
  for (let i = 0; i < 200; i++) {
    const n = roll('number', { range: { from: 0, to: 9999 } }, Math.random)
    assert.ok(Number.isInteger(n) && n >= 0 && n <= 9999)
  }
  for (let i = 0; i < 50; i++) assert.notEqual(pickDish([], 'Phở', Math.random), 'Phở')
  const off = DISHES.filter((d) => d !== 'Xôi')
  assert.equal(pickDish(off, 'Xôi', Math.random), 'Xôi')
  assert.equal(toggleDish(off, 'Xôi'), off) // the last one stays on
  assert.equal(activeDishes(toggleDish(off, 'Phở')).length, 2)
})

test('steppers of the pickers', () => {
  assert.deepEqual([1, 9, 10, 45, 50, 90, 100, 900, 1000, 9000].map((v) => stepTo(v, 1)), [2, 10, 15, 50, 60, 100, 200, 1000, 2000, 9999])
  assert.deepEqual([2, 10, 15, 50, 60, 100, 200, 9999].map((v) => stepTo(v, -1)), [1, 9, 10, 45, 50, 90, 100, 9000])
  assert.deepEqual(stepRange({ from: 9, to: 10 }, 'from', 1), { from: 9, to: 10 })
  assert.deepEqual(stepRange({ from: 9, to: 10 }, 'to', -1), { from: 9, to: 10 })
  assert.deepEqual(stepCount({ people: 8 }, 'people', 1), { people: 8 })
  assert.deepEqual(stepCount({ dice: 1 }, 'dice', -1), { dice: 1 })
})

test('a shake needs two strong spikes close together, in any unit', () => {
  for (const g of [981, 9.81, 1000]) {
    const shake = createShake()
    let t = 0
    const feed = (k) => shake(0, 0, g * k, (t += 100))
    assert.equal(feed(1), false)
    assert.equal(feed(1.05), false) // normal wrist movement
    assert.equal(feed(2.5), false) // one bump is not a shake
    assert.equal(feed(1), false)
    assert.equal(feed(2.5), true)
    assert.equal(feed(1), false)
    assert.equal(feed(2.5), false) // resting after a shake
    assert.equal(feed(1), false)
    t += 3000
    assert.equal(feed(2.5), false)
    assert.equal(feed(2.5), false) // still the same spike
  }
})

test('the question bank is big, complete and has no duplicates', () => {
  assert.ok(QUESTIONS.length >= 60)
  const topics = new Set(QUESTIONS.map((q) => q.t))
  assert.deepEqual([...topics].sort(), ['Lập trình', 'Lịch sử', 'Tiếng Anh', 'Địa lý'])
  assert.equal(new Set(QUESTIONS.map((q) => q.q)).size, QUESTIONS.length)
  for (const q of QUESTIONS) {
    assert.equal(new Set(q.a).size, 4, q.q)
    assert.ok(q.a.every((a) => a.length <= 26), q.q)
  }
  const rights = QUESTIONS.map((_, id) => choicesOf(id).right)
  assert.ok([0, 1, 2, 3].every((i) => rights.filter((r) => r === i).length > QUESTIONS.length / 8))
  QUESTIONS.forEach((q, id) => assert.equal(choicesOf(id).answers[choicesOf(id).right], q.a[0]))
})

test('one question a day, none repeated until all were asked', () => {
  let quiz = emptyQuiz()
  let day = '2026-12-22'
  const seen = []
  for (let i = 0; i < QUESTIONS.length; i++) {
    quiz = quizOfDay(quiz, day, Math.random)
    assert.equal(quizOfDay(quiz, day, Math.random), quiz) // same day, same question
    seen.push(quiz.id)
    day = shiftDay(day, 1)
  }
  assert.equal(new Set(seen).size, QUESTIONS.length)
  quiz = quizOfDay(quiz, day, Math.random)
  assert.equal(quiz.used.length, 1) // a new round
})

test('streak of correct days', () => {
  let quiz = emptyQuiz()
  const play = (day, good) => {
    quiz = quizOfDay(quiz, day, Math.random)
    const { right } = choicesOf(quiz.id)
    quiz = answer(quiz, day, good ? right : (right + 1) % 4)
  }
  play('2026-12-20', true)
  play('2026-12-21', true)
  assert.equal(stateOf(quiz, '2026-12-21'), 'right')
  assert.equal(answer(quiz, '2026-12-21', 0), quiz) // only once a day
  assert.equal(streakOf(quiz, '2026-12-22'), 2) // not answered yet today
  play('2026-12-22', true)
  assert.deepEqual([streakOf(quiz, '2026-12-22'), quiz.best, quiz.answered, quiz.correct], [3, 3, 3, 3])
  assert.equal(streakOf(quiz, '2026-12-24'), 0) // a day was skipped
  play('2026-12-23', false)
  assert.deepEqual([stateOf(quiz, '2026-12-23'), streakOf(quiz, '2026-12-23'), quiz.best], ['wrong', 0, 3])
  play('2026-12-25', true)
  assert.equal(streakOf(quiz, '2026-12-25'), 1)
})

test('saved data from any version opens without crashing', () => {
  for (const text of ['', 'null', '42', '"x"', '{', '[]', '{"people":99,"dice":"2","off":"Phở","range":{"from":50,"to":3},"quiz":{"id":9999,"used":[1,"a",9999],"picked":7}}']) {
    const s = parse(text)
    assert.ok(s.people >= 2 && s.people <= 8 && s.dice >= 1 && s.dice <= 3)
    assert.ok(s.range.to > s.range.from)
    assert.ok(Array.isArray(s.off) && Array.isArray(s.countdowns))
    assert.deepEqual(s.quiz.used.every((id) => QUESTIONS[id]), true)
    assert.equal(s.quiz.picked, -1)
  }
  assert.deepEqual(parseQuiz({ ...emptyQuiz(), id: 3, day: 'x', picked: 2 }).picked, 2)
  assert.equal(parse(JSON.stringify({ off: DISHES })).off.length, DISHES.length - 1)
})
