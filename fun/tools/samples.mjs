// One example of every screen and state, built with the real view code.
// Used by the layout test and by design/mockups.mjs.
import { addItem, defaultItems, newDraft, stepDate } from '../utils/countdown.js'
import { answer, choicesOf, dayKey, emptyQuiz, quizOfDay, shiftDay } from '../utils/quiz.js'
import { DISHES } from '../utils/random.js'
import { QUESTIONS } from '../utils/questions.js'
import { parse } from '../utils/state.js'
import {
  buildAddDate, buildAddNames, buildCountdowns, buildDetail, buildDishes, buildLunch, buildMenu, buildQuiz,
  buildRandom, buildWidget, RANDOM_SCREENS, SCREEN_H,
} from '../utils/view.js'

export const NOW = new Date(2026, 11, 22, 15, 20, 7).getTime()
const TODAY = dayKey(NOW)

const split = (ops, count) => Array.from({ length: count }, (_, i) =>
  ops.filter((op) => Math.floor(op.y / SCREEN_H) === i).map((op) => ({ ...op, y: op.y - i * SCREEN_H })))

// The question with the longest text, so the tallest quiz page is checked.
const longest = QUESTIONS.map((_, id) => id).sort((a, b) => QUESTIONS[b].q.length - QUESTIONS[a].q.length)[0]

export function sampleState() {
  let countdowns = defaultItems()
  const add = (name, y, m, d, yearly) => { countdowns = addItem(countdowns, { name, y, m, d, yearly }) }
  add('Sinh nhật', 2026, 12, 22, true) // today
  add('Ra mắt sản phẩm', 2026, 12, 23, false)
  add('Chuyến đi', 2027, 3, 14, false)
  add('Thi', 2026, 11, 2, false) // over
  const base = parse('')
  const quiz = { ...quizOfDay({ ...emptyQuiz(), last: shiftDay(TODAY, -1), count: 3, best: 7, answered: 20, correct: 15 }, TODAY, () => 0.5) }
  return { ...base, countdowns, quiz, dish: 'Bún chả' }
}

export function samples() {
  const s = sampleState()
  const empty = parse('')
  const blank = { ...empty, countdowns: [], quiz: quizOfDay(empty.quiz, TODAY, () => 0) }
  const full = { ...s, countdowns: [...s.countdowns, { id: 9, kind: 'custom', name: 'Nghỉ phép', y: 2036, m: 12, d: 31, yearly: false }] }
  const pick = (quiz, good) => answer(quiz, TODAY, good ? choicesOf(quiz.id).right : (choicesOf(quiz.id).right + 1) % 4)
  const right = { ...s, quiz: pick(s.quiz, true) }
  const wrong = { ...s, quiz: pick(s.quiz, false) }
  const tall = { ...s, quiz: { ...s.quiz, id: longest } }
  const draft = newDraft('Ra mắt sản phẩm', NOW)
  const random = split(buildRandom(s, {}, true), RANDOM_SCREENS)
  const results = { people: 7, coin: 'heads', tally: { heads: 3, tails: 2 }, dice: [6, 3, 5], number: 9999 }
  const rolled = split(buildRandom({ ...s, dice: 3, range: { from: 1000, to: 9999 } }, results, true), RANDOM_SCREENS)
  const rolling = split(buildRandom(s, { people: 3, coin: 'tails', dice: [2, 4], number: 42, rolling: 'coin' }, false), RANDOM_SCREENS)
  const one = split(buildRandom({ ...s, dice: 1, people: 8 }, { dice: [1], coin: 'tails' }, false), RANDOM_SCREENS)
  const id = (kind) => s.countdowns.find((i) => i.kind === kind || i.name === kind).id
  const allOff = { ...s, off: DISHES.slice(0, -1) }
  return {
    'menu': buildMenu(s, NOW, TODAY),
    'menu streak': buildMenu(right, NOW, TODAY),
    'menu empty': buildMenu(blank, NOW, TODAY),
    'countdowns': buildCountdowns(s, NOW),
    'countdowns full': buildCountdowns(full, NOW),
    'countdowns empty': buildCountdowns(blank, NOW),
    'detail tet': buildDetail(s, id('tet'), NOW),
    'detail tomorrow': buildDetail(s, id('Ra mắt sản phẩm'), NOW),
    'detail today': buildDetail(s, id('Sinh nhật'), NOW, false),
    'detail over': buildDetail(s, id('Thi'), NOW),
    'detail far': buildDetail(full, 9, NOW),
    'detail confirm': buildDetail(s, id('xmas'), NOW, true),
    'detail gone': buildDetail(s, 99, NOW),
    'add names': buildAddNames({ ...s, countdowns: s.countdowns.filter((i) => i.kind !== 'tet' && i.kind !== 'xmas' && i.kind !== 'newyear') }),
    'add names no holidays': buildAddNames(s),
    'add date': buildAddDate(draft, NOW),
    'add date past': buildAddDate(stepDate({ ...draft, y: 2026, m: 12, d: 1 }, 'd', 0, NOW), NOW),
    'add date yearly': buildAddDate({ ...newDraft('Sinh nhật', NOW), y: 2036, m: 2, d: 29 }, NOW),
    'lunch first': buildLunch({ ...s, dish: '' }, { shake: true }),
    'lunch': buildLunch(s),
    'lunch long': buildLunch(s, { dish: 'Cơm văn phòng', shake: true }),
    'lunch rolling': buildLunch(s, { dish: 'Bánh cuốn', rolling: true }),
    'dishes': buildDishes({ ...s, off: ['Lẩu', 'Xôi', 'Miến gà'] }),
    'dishes one left': buildDishes(allOff),
    'people': random[0],
    'people result': rolled[0],
    'people 8': one[0],
    'coin': random[1],
    'coin heads': rolled[1],
    'coin rolling': rolling[1],
    'coin tails': one[1],
    'dice': random[2],
    'dice three': rolled[2],
    'dice one': one[2],
    'dice rolling': rolling[2],
    'number': random[3],
    'number result': rolled[3],
    'number small': rolling[3],
    'quiz': buildQuiz(s, TODAY),
    'quiz right': buildQuiz(right, TODAY),
    'quiz wrong': buildQuiz(wrong, TODAY),
    'quiz longest': buildQuiz(tall, TODAY),
    'quiz longest answered': buildQuiz({ ...tall, quiz: pick(tall.quiz, false) }, TODAY),
    'widget': buildWidget(s, NOW, TODAY),
    'widget answered': buildWidget(right, NOW, TODAY),
    'widget wrong': buildWidget(wrong, new Date(2027, 1, 5, 23, 10).getTime(), TODAY),
    'widget tet today': buildWidget(s, new Date(2027, 1, 6, 9).getTime(), TODAY),
    'widget empty': buildWidget(blank, NOW, TODAY),
  }
}
