// One example of every screen and state, built with the real view code.
// Used by the layout test and by the contact sheet of make-assets.mjs.
import { begin, nextStep, ROUTINES } from '../utils/exercise.js'
import { doneMove, extend, initialState, MIN, pause, resume, setConfig, settle, skip, start } from '../utils/pomodoro.js'
import { dayKey, recordSession, shiftDay } from '../utils/stats.js'
import { buildDay, buildExercise, buildLabels, buildMain, buildSettings, buildTimer, SCREEN_H, SCREENS, TIME_SCREENS } from '../utils/view.js'

export const NOW = new Date(2026, 11, 21, 15, 20).getTime()

function withHistory(perDay) {
  let s = initialState(NOW)
  for (let i = 29; i >= 0; i--) {
    const day = new Date(2026, 11, 21 - i, 9, 0).getTime()
    const count = perDay(i)
    for (let n = 0; n < count; n++) s = recordSession(s, day + (n + 1) * 65 * MIN, 50, (n + i) % 5)
  }
  return s
}

const split = (ops, count) => Array.from({ length: count }, (_, i) =>
  ops.filter((op) => Math.floor(op.y / SCREEN_H) === i).map((op) => ({ ...op, y: op.y - i * SCREEN_H })))

export function samples() {
  const empty = initialState(NOW)
  const s = { ...withHistory((i) => [5, 3, 8, 0, 6, 2, 9][i % 7]), cycle: 1, moves: { '2026-12-21': 3, '2026-12-20': 2, '2026-12-14': 9 } }
  // Extremes: longest texts and the biggest numbers.
  let full = setConfig(withHistory(() => 13), NOW, { work: 120, break: 30, long: 60, every: 8, goal: 20, autoWork: true, vibrate: 0 })
  full = { ...full, label: 1, cycle: 7, streak: { ...full.streak, best: 1234 }, moves: { '2026-12-21': 140 } }
  const running = start(s, NOW - 18 * MIN)
  const paused = pause(running, NOW)
  const rest = skip(running, NOW - 4 * MIN)
  const long = settle(start({ ...s, cycle: 3 }, NOW - 55 * MIN), NOW)
  const idleBreak = settle(start(setConfig(s, NOW, { autoBreak: false }), NOW - 51 * MIN), NOW)
  const huge = extend(start(full, NOW))
  const timer = (state, isWidget) => buildTimer(state, NOW, isWidget)
  const today = dayKey(NOW)
  const main = split(buildMain(s, NOW), SCREENS)
  const mainFull = split(buildMain(huge, NOW), SCREENS)
  const mainEmpty = split(buildMain(empty, NOW), SCREENS)
  const goalMet = setConfig(s, NOW, { goal: 5 })
  const custom = setConfig(s, NOW, { work: 45 })
  const restOf = (routine) => ({ ...rest, routine })
  const moved = doneMove(rest, NOW, rest.breakNo)
  const noMove = setConfig(rest, NOW, { move: false })
  // The longest instruction of every routine.
  const exercises = Object.fromEntries(ROUTINES.map((r, id) => {
    const step = r.steps.reduce((best, [t], i) => (t.length > r.steps[best][0].length ? i : best), 0)
    let session = begin(id, NOW - 12000)
    for (let i = 0; i < step; i++) session = nextStep(session, NOW - 12000)
    return [`exercise ${r.name}`, buildExercise(session, NOW, s)]
  }))
  let last = begin(0, NOW)
  for (let i = 0; i < 4; i++) last = nextStep(last, NOW)
  return {
    'timer idle': main[0],
    'timer running': split(buildMain(running, NOW), SCREENS)[0],
    'timer paused': split(buildMain(paused, NOW), SCREENS)[0],
    'timer break': split(buildMain(rest, NOW), SCREENS)[0],
    'timer long break': split(buildMain(long, NOW), SCREENS)[0],
    'timer idle break': split(buildMain(idleBreak, NOW), SCREENS)[0],
    'timer break lưng': split(buildMain(restOf(3), NOW), SCREENS)[0],
    'timer break done': split(buildMain(moved, NOW), SCREENS)[0],
    'timer break no exercise': split(buildMain(noMove, NOW), SCREENS)[0],
    'timer just started': timer(start(s, NOW)),
    'timer alarm failed': timer({ ...running, noAlarm: true }),
    'timer extremes': mainFull[0],
    'today': main[1],
    'today empty': mainEmpty[1],
    'today extremes': mainFull[1],
    'today goal met': split(buildMain(goalMet, NOW), SCREENS)[1],
    'week': main[2],
    'week empty': mainEmpty[2],
    'week extremes': mainFull[2],
    'day': buildDay(s, shiftDay(today, -2), NOW),
    'day today': buildDay(s, today, NOW),
    'day empty': buildDay(s, shiftDay(today, -3), NOW),
    'settings menu': main[3],
    'settings menu extremes': mainFull[3],
    'presets': split(buildSettings('time', s), TIME_SCREENS)[0],
    'presets custom': split(buildSettings('time', custom), TIME_SCREENS)[0],
    'custom': split(buildSettings('time', s), TIME_SCREENS)[1],
    'custom extremes': split(buildSettings('time', full), TIME_SCREENS)[1],
    'goal': buildSettings('goal', s),
    'auto': buildSettings('auto', s),
    'vibrate': buildSettings('vibrate', s),
    'labels': buildLabels(s),
    'move settings': buildSettings('move', setConfig(s, NOW, { areas: 0b010110 })),
    'move settings off': buildSettings('move', setConfig(s, NOW, { move: false })),
    'eye settings': buildSettings('eye', s),
    'eye settings on': buildSettings('eye', setConfig(s, NOW, { eye: true })),
    ...exercises,
    'exercise 99 s': buildExercise({ ...begin(4, NOW), end: NOW + 99000 }, NOW, full),
    'exercise done': buildExercise(last, NOW, s),
    'exercise done extremes': buildExercise(last, NOW, full),
    'widget idle': timer(empty, true),
    'widget running': timer(running, true),
    'widget paused': timer(paused, true),
    'widget resumed break': timer(resume(pause(rest, NOW), NOW), true),
    'widget break lưng': timer(restOf(3), true),
    'widget break done': timer(moved, true),
    'widget break no exercise': timer(noMove, true),
  }
}
