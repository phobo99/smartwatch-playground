// One example of every screen and state, built with the real view code.
// Used by design/mockups.mjs (contact sheet, widget preview) and the layout test.
import { dayKey, initialState, setBook, setReminder, setTarget, shiftDay, tap, toggleHabit } from '../utils/habits.js'
import { buildBook, buildHabit, buildMain, buildManage, buildReminder, buildToday, HABIT_SCREENS, MAIN_SCREENS, BOOK_SCREENS, SCREEN_H } from '../utils/view.js'

export const NOW = new Date(2026, 11, 22, 19, 40).getTime()
const TODAY = dayKey(NOW)

// Five habits with 60 days of history; pattern(i, n) says how much of habit n was done i days ago.
export function withHistory(ids, pattern, now = NOW) {
  let s = initialState(now)
  ids.forEach((id) => { s = toggleHabit(s, now, id) })
  const log = {}
  for (let i = 60; i >= 1; i--) {
    const day = shiftDay(dayKey(now), -i)
    s.active.forEach((a, n) => {
      const v = pattern(i, n)
      if (v) log[day] = { ...(log[day] || {}), [a.id]: a.target ? [Math.round(v * a.target), a.target] : 1 }
    })
  }
  return { ...s, log }
}

const split = (ops, count) => Array.from({ length: count }, (_, i) =>
  ops.filter((op) => Math.floor(op.y / SCREEN_H) === i).map((op) => ({ ...op, y: op.y - i * SCREEN_H })))

const FIVE = ['read', 'exercise', 'english', 'sleep', 'water']

export function samples() {
  const empty = initialState(NOW)
  let s = withHistory(FIVE, (i, n) => ((i * 7 + n * 3) % 10 < [8, 6, 7, 9, 5][n] ? 1 : (n === 0 || n === 4) && i % 3 ? 0.5 : 0))
  s = tap(tap(s, NOW, 'read'), NOW, 'read') // 10/20 pages
  s = tap(s, NOW, 'exercise')
  s = tap(tap(tap(s, NOW, 'water'), NOW, 'water'), NOW, 'water')
  s = setBook(setBook(setBook(s, NOW, { finished: 1 }), NOW, { finished: 1 }), NOW, { finished: 1 })
  s = { ...s, book: { ...s.book, read: { 2026: 1840 } } }
  const four = toggleHabit(s, NOW, 'water')
  const one = ['exercise', 'english', 'sleep', 'water'].reduce((x, id) => toggleHabit(x, NOW, id), s)
  let allDone = s
  ;['english', 'sleep'].forEach((id) => { allDone = tap(allDone, NOW, id) })
  allDone = tap(tap(allDone, NOW, 'read'), NOW, 'read')
  for (let i = 0; i < 5; i++) allDone = tap(allDone, NOW, 'water')
  // Extremes: longest names, biggest numbers.
  let big = withHistory(['nosocial', 'pushup', 'meditate', 'vitamin', 'read'], () => 1)
  big = setTarget(big, NOW, { id: 'pushup', target: 300 })
  big = setTarget(big, NOW, { id: 'read', target: 300 })
  for (let i = 0; i < 29; i++) big = tap(big, NOW, 'pushup')
  for (let i = 0; i < 59; i++) big = tap(big, NOW, 'read')
  big = { ...big, carry: { nosocial: 940 }, best: { nosocial: 940, pushup: 1200 } }
  big = { ...big, book: { goal: 100, pages: 1000, done: { 2026: 99 }, read: { 2026: 1234567 } } }
  big = setReminder(big, NOW, { on: true, hour: 23, minute: 55 })
  const met = { ...s, book: { ...s.book, goal: 3 } }
  const on = setReminder(s, NOW, { on: true, hour: 21, minute: 30 })
  const ok = { sig: '21:30', count: 14, error: '' }
  const fresh = toggleHabit(empty, NOW, 'meditate')

  const main = split(buildMain(s, NOW, ok), MAIN_SCREENS)
  const mainOn = split(buildMain(on, NOW, ok), MAIN_SCREENS)
  const mainBig = split(buildMain(big, NOW, { error: 'refused' }), MAIN_SCREENS)
  const mainEmpty = split(buildMain(empty, NOW, ok), MAIN_SCREENS)
  const habit = (state, id, day) => split(buildHabit(state, id, NOW, day), HABIT_SCREENS)
  const book = (state) => split(buildBook(state, NOW), BOOK_SCREENS)
  const yesterday = shiftDay(TODAY, -1)
  return {
    'today': main[0],
    'today 4 + add': split(buildMain(four, NOW, ok), MAIN_SCREENS)[0],
    'today one': split(buildMain(one, NOW, ok), MAIN_SCREENS)[0],
    'today all done': split(buildMain(allDone, NOW, ok), MAIN_SCREENS)[0],
    'today empty': mainEmpty[0],
    'today extremes': mainBig[0],
    'week': main[1],
    'week one': split(buildMain(one, NOW, ok), MAIN_SCREENS)[1],
    'week empty': mainEmpty[1],
    'week extremes': mainBig[1],
    'menu': main[2],
    'menu reminder on': mainOn[2],
    'menu extremes': mainBig[2],
    'habit stats check': habit(s, 'english')[0],
    'habit stats count': habit(s, 'read')[0],
    'habit stats new': habit(fresh, 'meditate')[0],
    'habit stats extremes': habit(big, 'nosocial')[0],
    'habit log check': habit(s, 'english')[1],
    'habit log check done': habit(s, 'exercise', yesterday)[1],
    'habit log count': habit(s, 'read')[1],
    'habit log count yesterday': habit(s, 'water', yesterday)[1],
    'habit log extremes': habit(big, 'pushup')[1],
    'habit log removed': habit(one, 'water')[1],
    'manage': buildManage(s),
    'manage empty': buildManage(empty),
    'manage one': buildManage(one),
    'reminder off': buildReminder(s, { sig: 'off', count: 0, error: '' }, false),
    'reminder on': buildReminder(on, ok, false),
    'reminder refused': buildReminder(s, { sig: 'off', count: 0, error: '' }, true),
    'reminder alarm error': buildReminder(big, { sig: '23:55', count: 0, error: 'refused' }, false),
    'book': book(s)[0],
    'book goal met': book(met)[0],
    'book no reading': book(toggleHabit(one, NOW, 'read'))[0],
    'book extremes': book(big)[0],
    'book empty': book(empty)[0],
    'book goal': book(s)[1],
    'book goal extremes': book(big)[1],
    'widget': buildToday(s, NOW, true),
    'widget all done': buildToday(allDone, NOW, true),
    'widget empty': buildToday(empty, NOW, true),
    'widget extremes': buildToday(big, NOW, true),
  }
}
