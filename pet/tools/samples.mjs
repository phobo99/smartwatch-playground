// One example of every screen and state, built with the real view code.
// Used by the layout test and by design/mockups.mjs.
import { feed, initialState, play, withSensors } from '../utils/pet.js'
import { buildMain, buildPet, SCREEN_H, SCREENS } from '../utils/view.js'

export const NOW = new Date(2026, 11, 22, 15, 20).getTime()
const at = (h, m = 0, day = 22) => new Date(2026, 11, day, h, m).getTime()

const READ = { steps: 6400, goal: 8000, sleep: 412, stand: 6, standGoal: 12, rest: 61 }

// A pet with `days` of history. week(i) gives the sensors of day i (0 = today).
export function withHistory(days, week = () => READ) {
  let s = initialState(at(9, 0, 22 - days))
  for (let i = days; i >= 1; i--) {
    const day = 22 - i
    s = withSensors(s, at(21, 0, day), week(i))
    s = feed(s, at(8, 0, day))
    s = feed(s, at(12, 0, day))
    if (i % 2) s = play(s, at(16, 0, day))
  }
  return { ...s, feedback: null }
}

const split = (ops) => Array.from({ length: SCREENS }, (_, i) =>
  ops.filter((op) => Math.floor(op.y / SCREEN_H) === i).map((op) => ({ ...op, y: op.y - i * SCREEN_H })))

const VARIED = (i) => [
  { steps: 9100, goal: 8000, sleep: 450, stand: 10, standGoal: 12, rest: 60 },
  { steps: 2300, goal: 8000, sleep: 280, stand: 4, standGoal: 12, rest: 64 },
  { steps: 5200, goal: 8000, sleep: 400, stand: 8, standGoal: 12, rest: 62 },
  { steps: 700, goal: 8000, sleep: 380, stand: 2, standGoal: 12, rest: 61 },
  { steps: 12500, goal: 8000, sleep: 470, stand: 12, standGoal: 12, rest: 59 },
  { steps: 6100, goal: 8000, sleep: 430, stand: 7, standGoal: 12, rest: 60 },
][i % 6]

export function samples() {
  const s = withHistory(12, VARIED)
  const fresh = initialState(NOW)
  const old = withHistory(59, VARIED) // grown up, level 6+
  const baby = withHistory(1)
  const with_ = (state, read, now = NOW) => withSensors(state, now, read)
  const low = with_(s, { steps: 1200, goal: 8000, sleep: 420, stand: 1, standGoal: 12, rest: 61 })
  const good = with_(feed(s, at(12, 30)), { ...READ, steps: 6400 })
  const normal = with_(feed(s, at(12, 30)), { ...READ, steps: 3600, stand: 5 })
  const sitting = with_(feed(s, at(12, 30)), { ...READ, steps: 5800, stand: 1 })
  const short = with_(s, { ...READ, sleep: 262 }, at(10, 5))
  const goal = with_(s, { ...READ, steps: 10240 })
  const fed = { ...feed(normal, NOW - 60000) }
  const full = feed(fed, NOW)
  const played = play(normal, NOW)
  const missing = with_(fresh, { steps: 900, goal: 8000, sleep: null, stand: null, standGoal: null, rest: null })
  const big = with_(old, { steps: 123456, goal: 30000, sleep: 1439, stand: 24, standGoal: 24, rest: 199 })
  const many = [0, 1, 2, 3, 4, 5].reduce((st, i) => play(feed(st, at(7 + i * 2)), at(8 + i * 2)), big)
  const pet = (state, now = NOW, frame = 0) => split(buildMain(state, now, frame))[0]
  const main = split(buildMain(normal, NOW, 0))
  return {
    'pet after lunch': main[0],
    'pet happy': pet(good),
    'pet sad': pet(low),
    'pet sitting': pet(sitting),
    'pet sleepy morning': pet(short, at(10, 5), 1),
    'pet excited goal': pet(goal),
    'pet fed': pet(fed, NOW, 1),
    'pet full': pet(full),
    'pet played': pet(played),
    'pet evening': pet(normal, at(20, 30)),
    'pet night': pet(normal, at(23, 10), 1),
    'pet early': pet(normal, at(5, 10)),
    'pet new': pet(missing),
    'pet baby': pet(baby),
    'pet grown': pet(big),
    'today': main[1],
    'today missing': split(buildMain(missing, NOW, 0))[1],
    'today extremes': split(buildMain(many, NOW, 0))[1],
    'week': main[2],
    'week new': split(buildMain(missing, NOW, 0))[2],
    'week extremes': split(buildMain(big, NOW, 0))[2],
    'grow': main[3],
    'grow new': split(buildMain(missing, NOW, 0))[3],
    'grow max': split(buildMain(big, NOW, 0))[3],
    'widget': buildPet(good, NOW, 0, true),
    'widget sad': buildPet(low, NOW, 0, true),
    'widget fed': buildPet(fed, NOW, 0, true),
    'widget night': buildPet(normal, at(23, 10), 1, true),
    'widget extremes': buildPet(many, NOW, 0, true),
  }
}

