import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { DECKS, POS, decodeUtf8, deckFile, parseLine, splitLines } from '../utils/decks.js'
import {
  answer, counts, dayNum, dueKeys, initialState, INTERVALS, nextCard, nextRemind, parseState, reminderText,
  stats, stepPerDay, stepRemind, toggleDeck,
} from '../utils/srs.js'

const DAY = 86400000
const T0 = new Date(2026, 11, 22, 9, 0).getTime()
const at = (days, hours = 0) => T0 + days * DAY + hours * 3600000
const read = (id) => readFileSync(new URL(`../assets/390x450-amazfit-bip-6/${deckFile(id)}`, import.meta.url))

test('deck files match the list, are well formed and have no repeated word', () => {
  const words = new Set()
  let total = 0
  for (const d of DECKS) {
    const lines = splitLines(decodeUtf8(read(d.id)))
    assert.equal(lines.length, d.count, d.id)
    for (const line of lines) {
      const c = parseLine(line)
      assert.equal(line.split('|').length, 5, line)
      assert.ok(POS[c.pos], line)
      assert.ok(c.word && c.meaning && c.example, line)
      assert.ok(c.word.length <= 20 && c.meaning.length <= 38 && c.example.length <= 60 && c.hint.length <= 18, line)
      assert.ok(!words.has(c.word.toLowerCase()), `repeated ${c.word}`)
      words.add(c.word.toLowerCase())
    }
    total += lines.length
  }
  assert.ok(total >= 300)
})

test('the deck data stays small', () => {
  const bytes = DECKS.reduce((n, d) => n + statSync(new URL(`../assets/390x450-amazfit-bip-6/${deckFile(d.id)}`, import.meta.url)).size, 0)
  assert.ok(bytes < 32 * 1024, `${bytes} bytes`)
  for (const d of DECKS) assert.ok(read(d.id).length < 10 * 1024, d.id)
})

test('the UTF-8 decoder matches node', () => {
  for (const d of DECKS) assert.equal(decodeUtf8(read(d.id)), read(d.id).toString('utf8'))
  const odd = Buffer.from('a€😀ữ', 'utf8')
  assert.equal(decodeUtf8(odd), 'a€😀ữ')
})

test('new cards come from the decks in turn, up to the daily limit', () => {
  let s = initialState()
  assert.deepEqual(counts(s, T0), { review: 0, fresh: 10 })
  const seen = []
  for (let i = 0; i < 10; i++) {
    const next = nextCard(s, T0)
    assert.equal(next.kind, 'new')
    seen.push(next.key)
    s = answer(s, T0, next.key, true)
  }
  assert.deepEqual(seen.slice(0, 5), ['it:0', 'meet:0', 'daily:0', 'phrasal:0', 'it:1'])
  assert.deepEqual(counts(s, T0), { review: 0, fresh: 0 })
  assert.equal(nextCard(s, T0).kind, 'extra')
  // Tomorrow: the ten come back for review, and ten new ones are allowed.
  assert.deepEqual(counts(s, at(1)), { review: 10, fresh: 10 })
})

test('Leitner boxes: right moves up and waits longer, wrong starts again today', () => {
  let s = initialState()
  const key = 'it:0'
  s = answer(s, T0, key, true)
  assert.deepEqual(s.cards[key].slice(0, 2), [1, dayNum(T0) + 1])
  const dueAt = () => at(s.cards[key][1] - dayNum(T0))
  for (let box = 2; box <= 6; box++) {
    const when = dueAt()
    assert.ok(!dueKeys(s, when - DAY).includes(key))
    s = answer(s, when, key, true)
    assert.deepEqual(s.cards[key].slice(0, 2), [box, dayNum(when) + INTERVALS[box]])
  }
  s = answer(s, dueAt(), key, true)
  assert.equal(s.cards[key][0], 6) // stays in the last box
  const day = s.cards[key][1] - dayNum(T0)
  s = answer(s, at(day), key, false)
  assert.deepEqual(s.cards[key].slice(0, 2), [0, dayNum(at(day))])
  assert.ok(dueKeys(s, at(day)).includes(key))
})

test('a missed card waits for one other card', () => {
  let s = initialState()
  s = answer(s, T0, nextCard(s, T0).key, false)
  const next = nextCard(s, T0)
  assert.equal(next.key, 'meet:0')
  s = answer(s, T0, next.key, true)
  assert.deepEqual(nextCard(s, T0), { key: 'it:0', kind: 'review' })
})

test('extra practice keeps the plan on a right answer and brings the card back on a wrong one', () => {
  let s = stepPerDay(stepPerDay(initialState(), -1), -1) // 0 new a day
  assert.equal(nextCard(s, T0), null)
  s = stepPerDay(s, 1)
  s = answer(s, T0, 'it:0', true)
  const extra = nextCard(stepPerDay(s, -1), T0)
  assert.deepEqual(extra, { key: 'it:0', kind: 'extra' })
  const right = answer(s, T0, 'it:0', true)
  assert.deepEqual(right.cards['it:0'].slice(0, 2), s.cards['it:0'].slice(0, 2))
  const wrong = answer(s, T0, 'it:0', false)
  assert.deepEqual(wrong.cards['it:0'].slice(0, 2), [0, dayNum(T0)])
})

test('a deck turned off pauses its cards and keeps their progress', () => {
  let s = initialState()
  s = answer(s, T0, 'it:0', true)
  s = answer(s, T0, 'meet:0', true)
  s = toggleDeck(s, 'it')
  assert.deepEqual(dueKeys(s, at(1)), ['meet:0'])
  assert.ok(s.cards['it:0'])
  assert.ok(!nextCard(s, at(1)).key.startsWith('it:'))
  s = toggleDeck(s, 'it')
  assert.deepEqual(s.cfg.decks, ['it', 'meet', 'daily', 'phrasal'])
  for (const d of DECKS) s = toggleDeck(s, d.id)
  assert.equal(nextCard(s, at(1)), null)
})

test('stats: learned, mastered, streak and accuracy of 7 days', () => {
  let s = initialState()
  s = answer(s, at(-2), 'it:0', true)
  s = answer(s, at(-1), 'it:0', true)
  s = answer(s, at(-1), 'meet:0', false)
  let st = stats(s, T0)
  assert.equal(st.seen, 2)
  assert.equal(st.learned, 1)
  assert.equal(st.streak, 2) // today without answers does not break it
  assert.equal(st.accuracy, 67)
  assert.equal(st.week.length, 7)
  st = stats(s, at(2))
  assert.equal(st.streak, 0)
  assert.equal(st.best, 2)
  assert.equal(stats(initialState(), T0).accuracy, null)
})

test('history is pruned and days roll over at midnight', () => {
  let s = initialState()
  for (let d = 0; d < 40; d++) s = answer(s, at(d), `it:${d}`, true)
  assert.equal(Object.keys(s.days).length, 30)
  assert.equal(s.streak.run, 40)
  const late = new Date(2026, 11, 22, 23, 59).getTime()
  s = answer(initialState(), late, 'it:0', true)
  assert.equal(counts(s, late).fresh, 9)
  assert.equal(counts(s, late + 2 * 60000).fresh, 10)
})

test('bad or foreign saved data never crashes', () => {
  for (const text of ['', 'null', '[]', '{', '{"cards":5}', JSON.stringify({ cards: { 'it:1': [9, 1, 1], 'x:1': [1, 1, 1], 'it:2': 'a' }, days: { bad: [1] }, cfg: { perDay: 99, decks: ['zz'] } })]) {
    const s = parseState(text)
    assert.deepEqual(Object.keys(s.cards), [])
    assert.ok(nextCard(s, T0) === null || typeof nextCard(s, T0).key === 'string')
  }
  const kept = parseState(JSON.stringify({ ...answer(initialState(), T0, 'it:0', true), extra: 1 }))
  assert.deepEqual(Object.keys(kept.cards), ['it:0'])
})

test('the reminder: next time, wrapping, and its text', () => {
  const evening = new Date(2026, 11, 22, 20, 0).getTime()
  assert.equal(nextRemind(20 * 60, evening - 60000), evening)
  assert.equal(nextRemind(20 * 60, evening), evening + DAY)
  let s = stepRemind(initialState(), 'hour', 4)
  assert.equal(s.cfg.remind.at, 0)
  s = stepRemind(s, 'minute', -1)
  assert.equal(s.cfg.remind.at, 45)
  assert.match(reminderText(initialState(), T0).content, /10 thẻ mới/)
  let done = stepPerDay(stepPerDay(initialState(), -1), -1)
  assert.equal(reminderText(done, T0), null)
  done = answer(answer(initialState(), at(-2), 'it:0', true), at(-1), 'it:0', true)
  assert.match(reminderText(done, T0).content, /Giữ chuỗi 2 ngày/)
})
