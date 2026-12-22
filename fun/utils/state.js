// The saved data, parsed safely: anything missing or broken falls back to a default.
import { parseItems } from './countdown.js'
import { parseQuiz } from './quiz.js'
import { DISHES, LIMITS, RANGE_MAX } from './random.js'

const int = (v, min, max, fallback) => (Number.isInteger(v) && v >= min && v <= max ? v : fallback)

export function parse(text) {
  let raw = {}
  try {
    raw = JSON.parse(text) || {}
  } catch (e) {
    raw = {}
  }
  if (typeof raw !== 'object') raw = {}
  const from = int(raw.range && raw.range.from, 0, RANGE_MAX - 1, 1)
  return {
    v: 1,
    countdowns: parseItems(raw.countdowns),
    off: Array.isArray(raw.off) ? raw.off.filter((d) => DISHES.includes(d)).slice(0, DISHES.length - 1) : [],
    dish: DISHES.includes(raw.dish) ? raw.dish : '',
    people: int(raw.people, LIMITS.people.min, LIMITS.people.max, 4),
    dice: int(raw.dice, LIMITS.dice.min, LIMITS.dice.max, 2),
    range: { from, to: int(raw.range && raw.range.to, from + 1, RANGE_MAX, Math.max(from + 1, 100)) },
    quiz: parseQuiz(raw.quiz),
  }
}
