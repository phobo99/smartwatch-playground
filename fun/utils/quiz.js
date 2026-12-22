// One quiz question a day, no repeats until the bank is used up, and a streak of correct days.
import { QUESTIONS } from './questions.js'

const pad = (n) => (n < 10 ? `0${n}` : `${n}`)
export const dayKey = (ms) => { const t = new Date(ms); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}` }
export function shiftDay(day, by) {
  const [y, m, d] = day.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + by, 12).getTime())
}

export const emptyQuiz = () => ({ used: [], day: '', id: -1, picked: -1, last: '', count: 0, best: 0, answered: 0, correct: 0 })

// The four answers in a fixed order of their own, so the right one is not always first.
export function choicesOf(id) {
  const q = QUESTIONS[id]
  let seed = id * 2654435761 + 1
  // mulberry32: small and well mixed
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const order = [0, 1, 2, 3]
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(next() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return { question: q.q, topic: q.t, answers: order.map((n) => q.a[n]), right: order.indexOf(0) }
}

// The question of the day; a new day draws one not asked before.
export function quizOfDay(quiz, today, rand) {
  if (quiz.day === today && QUESTIONS[quiz.id]) return quiz
  let used = quiz.used.filter((id) => QUESTIONS[id])
  if (used.length >= QUESTIONS.length) used = []
  const left = QUESTIONS.map((_, id) => id).filter((id) => !used.includes(id))
  const id = left[Math.min(left.length - 1, Math.floor(rand() * left.length))]
  return { ...quiz, used: [...used, id], day: today, id, picked: -1 }
}

export function answer(quiz, today, choice) {
  if (quiz.day !== today || quiz.picked >= 0) return quiz
  const good = choice === choicesOf(quiz.id).right
  const count = good ? (quiz.last === shiftDay(today, -1) ? quiz.count + 1 : 1) : 0
  return {
    ...quiz,
    picked: choice,
    last: good ? today : quiz.last,
    count,
    best: Math.max(quiz.best, count),
    answered: quiz.answered + 1,
    correct: quiz.correct + (good ? 1 : 0),
  }
}

// Still alive while yesterday was right and today is not answered yet.
export function streakOf(quiz, today) {
  return quiz.last === today || quiz.last === shiftDay(today, -1) ? quiz.count : 0
}

// 'new' | 'right' | 'wrong' for today.
export function stateOf(quiz, today) {
  if (quiz.day !== today || quiz.picked < 0) return 'new'
  return quiz.picked === choicesOf(quiz.id).right ? 'right' : 'wrong'
}

export function parseQuiz(value) {
  const base = emptyQuiz()
  if (!value || typeof value !== 'object') return base
  const out = { ...base }
  for (const key of Object.keys(base)) if (typeof value[key] === typeof base[key]) out[key] = value[key]
  if (!Array.isArray(value.used)) out.used = []
  out.used = out.used.filter((id) => Number.isInteger(id) && QUESTIONS[id])
  if (!QUESTIONS[out.id]) Object.assign(out, { day: '', id: -1, picked: -1 })
  if (!(out.picked >= -1 && out.picked <= 3)) out.picked = -1
  return out
}
