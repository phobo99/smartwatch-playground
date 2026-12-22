// One example of every screen and state, built with the real view code.
// Used by the layout test and by ../design/mockups.mjs.
import { addGlass, initialState, MIN, planReminders, setConfig } from '../utils/water.js'
import { buildDay, buildMain, buildSettings, buildToday, SCREEN_H, SCREENS } from '../utils/view.js'

export const NOW = new Date(2026, 11, 22, 15, 20).getTime()
const day = (ago, h, m) => new Date(2026, 11, 22 - ago, h, m).getTime()

// glasses(ago) = how many 250 ml glasses that day, from 8:10 on, every 75 minutes.
function withHistory(glasses, cfg = {}) {
  let s = setConfig(initialState(day(30, 0, 0)), day(30, 0, 0), cfg)
  for (let ago = 29; ago >= 0; ago--) {
    for (let n = 0; n < glasses(ago); n++) {
      const t = day(ago, 8, 10) + n * 75 * MIN
      if (ago > 0 || t <= NOW) s = addGlass(s, t, [250, 250, 350, 150, 500][(n + ago) % 5])
    }
  }
  return s
}

const plan = (s, patch) => ({ times: planReminders(s, NOW), failed: 0, denied: false, ...patch })
const split = (ops) => Array.from({ length: SCREENS }, (_, i) =>
  ops.filter((op) => Math.floor(op.y / SCREEN_H) === i).map((op) => ({ ...op, y: op.y - i * SCREEN_H })))
const today = '2026-12-22'

export function samples() {
  const s = withHistory((ago) => [5, 9, 7, 0, 8, 4, 10][ago % 7], { remind: true })
  const empty = initialState(NOW)
  const done = addGlass(addGlass(addGlass(s, NOW - 30 * MIN, 500), NOW - 20 * MIN, 500), NOW, 500)
  // Extremes: biggest numbers and longest texts.
  let full = withHistory(() => 40, { goal: 5000, glass: 500, remind: true, every: 90, from: 720, to: 1440 })
  full = { ...full, carry: { ...full.carry, run: 1200 } }
  const few = withHistory((ago) => (ago ? 2 : 1), { goal: 5000 })
  const main = split(buildMain(s, plan(s), NOW))
  const mainEmpty = split(buildMain(empty, plan(empty), NOW))
  const mainFull = split(buildMain(full, plan(full), NOW))
  const mainFew = split(buildMain(few, plan(few), NOW))
  const off = setConfig(s, NOW, { remind: false })
  return {
    'today': main[0],
    'today empty': mainEmpty[0],
    'today reached': split(buildMain(done, plan(done), NOW))[0],
    'today extremes': mainFull[0],
    'today far': mainFew[0],
    'today no permission': split(buildMain(s, plan(s, { denied: true, times: [] }), NOW))[0],
    'today alarm failed': split(buildMain(s, plan(s, { failed: 3 }), NOW))[0],
    'glasses': main[1],
    'glasses empty': mainEmpty[1],
    'glasses many': mainFull[1],
    'week': main[2],
    'week empty': mainEmpty[2],
    'week extremes': mainFull[2],
    'week low': mainFew[2],
    'day': buildDay(s, '2026-12-20', NOW),
    'day today': buildDay(s, today, NOW),
    'day empty': buildDay(s, '2026-12-19', NOW),
    'day many': buildDay(full, '2026-12-21', NOW),
    'day oldest': buildDay(s, '2026-10-24', NOW),
    'settings menu': main[3],
    'settings menu extremes': mainFull[3],
    'settings menu off': split(buildMain(off, plan(off), NOW))[3],
    'goal': buildSettings('goal', s, plan(s), NOW),
    'goal extremes': buildSettings('goal', full, plan(full), NOW),
    'glass': buildSettings('glass', s, plan(s), NOW),
    'remind on': buildSettings('remind', s, plan(s), NOW),
    'remind off': buildSettings('remind', off, plan(off), NOW),
    'remind tomorrow': buildSettings('remind', done, plan(done), NOW),
    'remind no permission': buildSettings('remind', s, plan(s, { denied: true, times: [] }), NOW),
    'remind failed': buildSettings('remind', full, plan(full, { failed: 2 }), NOW),
    'hours': buildSettings('hours', s, plan(s), NOW),
    'hours extremes': buildSettings('hours', full, plan(full), NOW),
    'widget': buildToday(s, plan(s), NOW, true),
    'widget empty': buildToday(empty, plan(empty), NOW, true),
    'widget reached': buildToday(done, plan(done), NOW, true),
    'widget extremes': buildToday(full, plan(full), NOW, true),
  }
}
