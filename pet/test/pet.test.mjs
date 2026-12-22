// The pure rules of the pet.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  dayKey, dayMood, dayXp, feed, HISTORY_DAYS, initialState, levelOf, levelStart, moodOf, noticeLevel, parseState, play,
  progressOf, prune, shiftDay, stageOf, today, totalXp, withSensors,
} from '../utils/pet.js'

const at = (h, m = 0, d = 22) => new Date(2026, 11, d, h, m).getTime()
const READ = { steps: 3600, goal: 8000, sleep: 420, stand: 5, standGoal: 12, rest: 61 }
const pet = (read, now = at(15)) => withSensors(initialState(now), now, { ...READ, ...read })

test('levels and stages', () => {
  assert.deepEqual([1, 2, 3, 6].map(levelStart), [0, 100, 300, 1500])
  assert.deepEqual([0, 99, 100, 299, 300, 1500].map(levelOf), [1, 1, 2, 2, 3, 6])
  assert.deepEqual([1, 2, 3, 5, 6, 20].map(stageOf), [0, 0, 1, 1, 2, 2])
})

test('day XP counts each part up to its cap', () => {
  const r = today(pet({ steps: 8000, sleep: 420, stand: 12 }), at(15))
  assert.equal(dayXp(r), 80)
  let s = pet({ steps: 99999, sleep: 900, stand: 24, standGoal: 12 })
  for (let h = 6; h < 22; h += 2) s = play(feed(s, at(h)), at(h, 30))
  assert.equal(dayXp(today(s, at(21))), 110)
  assert.equal(dayXp(today(pet({ steps: 0, sleep: null, stand: null }), at(15))), 0)
})

test('meals and plays too close together do not count', () => {
  let s = feed(pet({}), at(12))
  assert.equal(s.feedback.kind, 'fed')
  s = feed(s, at(12, 30))
  assert.equal(s.feedback.kind, 'full')
  s = feed(s, at(14))
  assert.deepEqual(today(s, at(14)).meals, [720, 840])
  s = play(play(s, at(15)), at(15, 10))
  assert.equal(s.feedback.kind, 'tired')
  assert.equal(today(s, at(15)).plays.length, 1)
})

test('sensor values never go down within a day, and missing ones keep the last value', () => {
  let s = pet({ steps: 5000, stand: 4 })
  s = withSensors(s, at(16), { steps: 0, goal: null, sleep: null, stand: null, standGoal: null, rest: null })
  assert.deepEqual([today(s, at(16)).steps, today(s, at(16)).stand, today(s, at(16)).sleep, today(s, at(16)).goal], [5000, 4, 420, 8000])
  const same = withSensors(s, at(16), {})
  assert.equal(same, s)
})

test('moods follow the day, gently', () => {
  assert.equal(moodOf(pet({ steps: 9000 }), at(15)).mood, 'excited')
  const low = moodOf(pet({ steps: 1200, stand: 3 }), at(15))
  assert.deepEqual(low, { mood: 'sad', reason: 'Hôm nay mới đi 1.200 bước, đi dạo cùng mình nhé?' })
  assert.equal(moodOf(feed(pet({ steps: 6000, stand: 7 }), at(13)), at(15)).mood, 'happy')
  assert.equal(moodOf(pet({ sleep: 250 }), at(10)).mood, 'sleepy')
  assert.equal(moodOf(pet({}), at(20, 30)).mood, 'sleepy')
  assert.equal(moodOf(pet({}), at(23)).mood, 'sleeping')
  assert.equal(moodOf(pet({}), at(5, 59)).mood, 'sleeping')
  assert.equal(moodOf(pet({ steps: 100 }), at(7)).reason, 'Chào buổi sáng! Hôm nay đi dạo chút nhé')
  // A tap reaction shows for a few minutes only.
  const fed = feed(pet({ steps: 1200 }), at(15))
  assert.equal(moodOf(fed, at(15, 2)).mood, 'excited')
  assert.equal(moodOf(fed, at(15, 6)).mood, 'normal')
  // No sensors at all: still a mood, never a crash.
  const none = pet({ steps: 0, goal: null, sleep: null, stand: null, standGoal: null, rest: null })
  assert.ok(moodOf(none, at(15)).reason)
  for (let h = 0; h < 24; h++) assert.ok(moodOf(none, at(h)).reason)
  // Never blames the user.
  const words = /lười|tệ|thất vọng|phải|kém/i
  for (const s of [none, pet({ steps: 0, stand: 0 }), pet({ sleep: 60 })]) {
    for (let h = 0; h < 24; h++) assert.ok(!words.test(moodOf(s, at(h)).reason))
  }
})

test('a higher resting heart rate than usual asks for rest', () => {
  let s = initialState(at(9, 0, 10))
  for (let d = 15; d < 22; d++) s = withSensors(s, at(12, 0, d), { ...READ, rest: 60 })
  s = withSensors(s, at(15), { ...READ, rest: 70 })
  assert.equal(moodOf(s, at(15)).reason, 'Nhịp tim nghỉ cao hơn mọi khi, nghỉ ngơi nhé')
})

test('day moods for the history', () => {
  const r = (read, meals = 0) => ({ ...today(pet(read), at(15)), meals: Array(meals).fill(600) })
  assert.equal(dayMood(null), null)
  assert.equal(dayMood(r({ steps: 9000, stand: 12 }, 3)), 'excited')
  assert.equal(dayMood(r({ steps: 6000, stand: 9 }, 2)), 'happy')
  assert.equal(dayMood(r({ steps: 1000, stand: 1, sleep: 200 })), 'sleepy')
  assert.equal(dayMood(r({ steps: 500, stand: 1, sleep: null })), 'sad')
})

test('history keeps 60 days and banks the XP of older ones', () => {
  let s = initialState(at(9, 0, 1))
  for (let d = -80; d <= 22; d++) s = withSensors(s, at(12, 0, d), { ...READ, steps: 8000 })
  const xp = totalXp(s)
  s = prune(s, at(12))
  assert.equal(Object.keys(s.days).length, HISTORY_DAYS)
  assert.equal(Object.keys(s.days)[0] >= shiftDay(dayKey(at(12)), 1 - HISTORY_DAYS), true)
  assert.equal(totalXp(s), xp)
})

test('a level up is noticed once, a new stage is a growth', () => {
  let s = initialState(at(9, 0, 15))
  for (let d = 18; d <= 22; d++) s = withSensors(s, at(21, 0, d), { ...READ, steps: 8000, stand: 12 })
  assert.equal(progressOf(s, at(21)).level, 3)
  s = noticeLevel(s, at(21))
  assert.equal(s.feedback.kind, 'grew')
  assert.equal(s.seenLevel, 3)
  assert.equal(noticeLevel(s, at(21)), s)
})

test('bad saved data never crashes', () => {
  const now = at(12)
  for (const text of ['', 'null', '{', '[]', '{"days":5}', '{"days":{"x":{}}}']) {
    const s = parseState(text, now)
    assert.equal(s.v, 1)
    assert.ok(moodOf(s, now).reason)
  }
  const s = parseState(JSON.stringify({ born: 'x', bank: -5, days: { '2026-12-20': { steps: 'a', meals: [1, 'b', 9999], sleep: -1 } } }), now)
  assert.deepEqual(s.days['2026-12-20'].meals, [1])
  assert.equal(s.days['2026-12-20'].sleep, null)
  assert.equal(s.bank, 0)
  assert.equal(s.born, '2026-12-22')
})
