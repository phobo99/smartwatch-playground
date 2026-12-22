// One example of every screen and state, built with the real view code.
// Used by the layout test and by ../design/mockups.mjs (contact sheet, widget preview).
import { readFileSync } from 'node:fs'
import { DECKS, cardKey, deckFile, parseLine, splitLines } from '../utils/decks.js'
import { answer, initialState, nextCard, setAlarmState, setRemind, stepPerDay, toggleDeck } from '../utils/srs.js'
import { buildMain, buildRemind, buildStudy, SCREEN_H, SCREENS } from '../utils/view.js'

export const NOW = new Date(2026, 11, 22, 20, 5).getTime()
const DAY = 86400000

const lines = {}
const deckLines = (id) => (lines[id] = lines[id] || splitLines(readFileSync(new URL(`../assets/390x450-amazfit-bip-6/${deckFile(id)}`, import.meta.url), 'utf8')))
export const cardOf = (key) => {
  const [deck, index] = key.split(':')
  return { key, deck, ...parseLine(deckLines(deck)[+index]) }
}
const shownOf = (s, now, revealed) => {
  const next = nextCard(s, now)
  return { next, card: next && cardOf(next.key), revealed }
}
// The card of all decks with the longest value of a field.
function longest(field) {
  let best = null
  for (const d of DECKS) deckLines(d.id).forEach((line, i) => {
    const card = cardOf(cardKey(d.id, i))
    if (!best || card[field].length > best[field].length) best = card
  })
  return best
}

// Three weeks of study, some wrong answers.
export function withHistory() {
  let s = initialState()
  for (let d = 20; d >= 0; d--) {
    const now = NOW - d * DAY - 10 * 3600000
    if (d % 6 === 3) continue
    for (let n = 0; n < 14; n++) {
      const next = nextCard(s, now)
      if (!next || next.kind === 'extra') break
      s = answer(s, now, next.key, (n + d) % 4 !== 0)
    }
  }
  return s
}

const split = (ops) => Array.from({ length: SCREENS }, (_, i) =>
  ops.filter((op) => Math.floor(op.y / SCREEN_H) === i).map((op) => ({ ...op, y: op.y - i * SCREEN_H })))

export function samples() {
  const empty = initialState()
  const s = withHistory()
  const main = (state, revealed) => split(buildMain(state, NOW, shownOf(state, NOW, revealed)))
  const study = (state, shown) => buildStudy(state, NOW, shown, false)
  const widget = (state, revealed) => buildStudy(state, NOW, shownOf(state, NOW, revealed), true)
  // Everything of today done: extra practice.
  let done = s
  for (let i = 0; i < 60; i++) {
    const next = nextCard(done, NOW)
    if (!next || next.kind === 'extra') break
    done = answer(done, NOW, next.key, true)
  }
  const extra = { next: nextCard(done, NOW), card: cardOf(nextCard(done, NOW).key), revealed: true }
  const word = longest('word')
  const meaning = longest('meaning')
  const example = longest('example')
  const fake = (card, kind, revealed) => ({ next: { key: card.key, kind }, card, revealed })
  const allOff = DECKS.reduce((st, d) => toggleDeck(st, d.id), empty)
  const reviewOnly = stepPerDay(stepPerDay(empty, -1), -1)
  const on = setAlarmState(setRemind(s, { on: true, at: 21 * 60 + 45 }), 'ok')
  const denied = setAlarmState(setRemind(s, { on: true }), 'denied')
  const failed = setAlarmState(setRemind(s, { on: true }), 'failed')
  const mostlyOff = toggleDeck(toggleDeck(s, 'daily'), 'phrasal')
  const huge = { ...s, streak: { last: '2026-12-22', run: 1234, best: 1234 } }
  return {
    'study new': main(empty)[0],
    'study review': main(s)[0],
    'study revealed': main(empty, true)[0],
    'study review revealed': main(s, true)[0],
    'study long word': study(s, fake(word, 'review', false)),
    'study long word revealed': study(s, fake(word, 'review', true)),
    'study long meaning': study(s, fake(meaning, 'new', true)),
    'study long example': study(s, fake(example, 'review', true)),
    'study extra': main(done)[0],
    'study extra revealed': study(done, extra),
    'study no decks': main(allOff)[0],
    'study nothing': main(reviewOnly)[0],
    'stats': main(s)[1],
    'stats empty': main(empty)[1],
    'stats extremes': main(huge)[1],
    'decks': main(s)[2],
    'decks some off': main(mostlyOff)[2],
    'settings': main(s)[3],
    'settings remind on': main(on)[3],
    'settings remind denied': main(denied)[3],
    'settings review only': main(reviewOnly)[3],
    'remind off': buildRemind(s),
    'remind on': buildRemind(on),
    'remind denied': buildRemind(denied),
    'remind failed': buildRemind(failed),
    'widget': widget(s),
    'widget revealed': widget(s, true),
    'widget extra': widget(done),
    'widget no decks': widget(allOff),
  }
}
