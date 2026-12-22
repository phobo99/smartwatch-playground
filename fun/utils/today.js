// Small helpers shared by the pages and the swipe widget, without any sensor import.
import { push } from '@zos/router'
import { dayKey, quizOfDay } from './quiz.js'
import { load, save } from './store.js'

// The saved state, with today's quiz question drawn if the day changed.
export function loadToday(now = Date.now()) {
  const s = load()
  const quiz = quizOfDay(s.quiz, dayKey(now), Math.random)
  return quiz === s.quiz ? s : save({ ...s, quiz })
}

export const openPage = (action) => push({ url: action.open, params: action.params })
