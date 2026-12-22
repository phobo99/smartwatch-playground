// Pure Pomodoro logic: no Zepp OS imports, `now` is always passed in (ms).
//
// state = {
//   v: 2,
//   phase:  'work' | 'break' | 'long'    idle means this phase waits to be started
//   status: 'idle' | 'running' | 'paused'
//   end, total, left: phase end (ms timestamp), its full length, and ms left while paused
//   cycle:  work sessions done since the last long break
//   chain:  how many more phases may start by themselves (see CHAIN)
//   at:     when the state last became idle
//   label:  index in LABELS for the current session
//   noAlarm: the watch refused to set the end alarm
//   cfg:    settings, applied from the next phase on
//   days, streak: history, see stats.js
//   routine: exercise of the current or last break (index in ROUTINES, -1 none)
//   breakNo: breaks started so far; moved: breakNo of the last exercise done
//   moves:  { 'YYYY-MM-DD': exercises done }
// }
import { ALL_AREAS, isRoutine, pickRoutine, routineSeconds, ROUTINES } from './exercise.js'
import { dayKey, legacyHistory, recordSession, shiftDay } from './stats.js'

export const MIN = 60 * 1000
export const EXTRA_MIN = 5
// Phases that may start by themselves after the last time the user opened the app or
// pressed a button. Alarms are planned for exactly these, so the timer never runs on
// without a reminder, and a forgotten auto chain does not count sessions all night.
export const CHAIN = 11

// Saved sessions refer to these by index: only append.
export const LABELS = ['Code', 'Review', 'Họp', 'Học', 'Khác']
const OTHER = 4

export const PRESETS = [
  { work: 25, break: 5, long: 15 },
  { work: 50, break: 10, long: 20 },
  { work: 90, break: 20, long: 30 },
]
export const LIMITS = {
  work: { min: 5, max: 120, step: 5 },
  break: { min: 1, max: 30, step: 1 },
  long: { min: 5, max: 60, step: 5 },
  every: { min: 2, max: 8, step: 1 },
  goal: { min: 1, max: 20, step: 1 },
  vibrate: { min: 0, max: 5, step: 1 },
}
// The lengths and auto flags are what version 1 did.
const DEFAULTS = {
  ...PRESETS[1], every: 4, goal: 8, autoBreak: true, autoWork: false, vibrate: 5, move: true, areas: ALL_AREAS, eye: false,
}
// 20-20-20: during work, every 20 minutes look 6 m away for 20 seconds.
export const EYE_EVERY = 20 * MIN
export const EYE_VIBRATE = 4 // gentle
const MOVE_DAYS = 14

export function initialState(now) {
  return {
    v: 2, phase: 'work', status: 'idle', end: 0, total: 0, left: 0, cycle: 0, chain: CHAIN, at: now,
    label: 0, noAlarm: false, cfg: DEFAULTS, days: {}, streak: { last: '', run: 0, best: 0 },
    routine: -1, breakNo: 0, moved: -1, moves: {},
  }
}

const run = (s, phase, from) => {
  const total = s.cfg[phase] * MIN
  return { ...s, phase, status: 'running', end: from + total, total, left: 0 }
}
const idle = (s, phase, at) => ({ ...s, phase, status: 'idle', end: 0, total: 0, left: 0, at })

// Leaves the current phase at time `at`. `done` is false when the user skipped it.
function advance(s, at, done) {
  let { cycle } = s
  let phase = 'work'
  if (s.phase === 'work') {
    if (done) cycle += 1
    phase = cycle >= s.cfg.every ? 'long' : 'break'
  } else if (s.phase === 'long') cycle = 0
  let next = { ...s, cycle }
  // Every break gets the next exercise in rotation.
  if (phase !== 'work') {
    next = { ...next, breakNo: s.breakNo + 1, routine: s.cfg.move ? pickRoutine(s.cfg.areas, s.routine) : -1 }
  }
  const auto = phase === 'work' ? s.cfg.autoWork : s.cfg.autoBreak
  return auto && s.chain > 0 ? { ...run(next, phase, at), chain: s.chain - 1 } : idle(next, phase, at)
}

// Applies everything that happened up to `now`. Returns the same object if nothing did.
export function settle(state, now) {
  let s = state
  while (s.status === 'running' && now >= s.end) {
    const before = s.phase === 'work' ? recordSession(s, s.end, Math.round(s.total / MIN), s.label) : s
    s = advance(before, s.end, true)
  }
  // An unfinished cycle does not carry over to another day.
  const untouched = s.phase === 'work' && s.cycle === 0
  if (s.status === 'idle' && !untouched && dayKey(s.at) !== dayKey(now)) s = { ...idle(s, 'work', now), cycle: 0 }
  return s
}

// Actions expect a settled state.
export const start = (s, now) => (s.status === 'idle' ? { ...run(s, s.phase, now), chain: CHAIN } : s)

export const pause = (s, now) =>
  (s.status === 'running' ? { ...s, status: 'paused', end: 0, left: s.end - now } : s)

export const resume = (s, now) =>
  (s.status === 'paused' ? { ...s, status: 'running', end: now + s.left, left: 0, chain: CHAIN } : s)

export const extend = (s) =>
  (s.status === 'running'
    ? { ...s, end: s.end + EXTRA_MIN * MIN, total: s.total + EXTRA_MIN * MIN, chain: CHAIN } : s)

// Skipped work is not a session. Idle work has nothing to skip.
export const skip = (s, now) =>
  (s.status === 'idle' && s.phase === 'work' ? s : advance({ ...s, chain: CHAIN }, now, false))

// Drops the current phase and waits for new work.
export const stop = (s, now) => ({ ...idle(s, 'work', now), cycle: s.phase === 'long' ? 0 : s.cycle })

export const setLabel = (s, now, label) => ({ ...s, label })
// The current phase keeps its own end and length; only later phases use the new values.
export const setConfig = (s, now, patch) => ({ ...s, cfg: cleanConfig({ ...s.cfg, ...patch }) })

// At least one area stays on.
export function toggleArea(s, now, area) {
  const areas = s.cfg.areas ^ (1 << area)
  return areas ? setConfig(s, now, { areas }) : s
}

export function stepConfig(s, now, { key, by }) {
  return setConfig(s, now, { [key]: s.cfg[key] + by * LIMITS[key].step })
}

const phaseLength = (s) => (s.status === 'idle' ? s.cfg[s.phase] * MIN : s.total)
const msLeft = (s, now) =>
  (s.status === 'running' ? Math.max(0, s.end - now) : s.status === 'paused' ? s.left : phaseLength(s))

export const secondsLeft = (s, now) => Math.ceil(msLeft(s, now) / 1000)
export const progress = (s, now) => Math.min(1, Math.max(0, 1 - msLeft(s, now) / phaseLength(s)))

// Counts the exercise of break number `breakNo` once.
export function doneMove(s, now, breakNo) {
  if (s.moved === breakNo) return s
  const day = dayKey(now)
  const oldest = shiftDay(day, 1 - MOVE_DAYS)
  const moves = {}
  for (const key of Object.keys(s.moves)) if (key >= oldest) moves[key] = s.moves[key]
  moves[day] = (moves[day] || 0) + 1
  return { ...s, moves, moved: breakNo }
}

// Exercises done today and since Monday.
export function moveCounts(s, now) {
  const today = dayKey(now)
  const monday = shiftDay(today, -((new Date(now).getDay() + 6) % 7))
  let week = 0
  for (const key of Object.keys(s.moves)) if (key >= monday && key <= today) week += s.moves[key]
  return { today: s.moves[today] || 0, week }
}

export const breakMove = (s) => (s.phase !== 'work' && s.cfg.move && isRoutine(s.routine) ? s.routine : -1)

// Every alarm needed until the user has to act, as [{ time, param }], time in UTC seconds.
// param is short ASCII: phase, minutes, next phase, its minutes, starts by itself, vibration.
export function alarmsFor(state) {
  const alarms = []
  let s = state
  while (s.status === 'running') {
    const next = advance(s, s.end, true)
    const param = [
      s.phase, Math.round(s.total / MIN), next.phase, s.cfg[next.phase],
      next.status === 'running' ? 1 : 0, s.cfg.vibrate, next.phase === 'work' ? -1 : next.routine,
    ].join()
    alarms.push({ time: Math.ceil(s.end / 1000), param })
    s = next
  }
  return alarms
}

// The next 20-20-20 reminder after `now` (ms), or 0: only in work phases that run with
// alarms, and not in the last minute of one, as its own end is notified anyway.
export function eyeTimeFor(state, now) {
  if (!state.cfg.eye) return 0
  let s = state
  while (s.status === 'running') {
    if (s.phase === 'work') {
      const from = s.end - s.total
      const time = from + Math.max(1, Math.floor((now - from) / EYE_EVERY) + 1) * EYE_EVERY
      if (time <= s.end - MIN) return time
    }
    s = advance(s, s.end, true)
  }
  return 0
}

// Only while work runs: an alarm left over from a paused phase stays silent.
export const eyeDue = (state) => state.cfg.eye && state.phase === 'work' && state.status === 'running'

export const EYE_MESSAGE = {
  title: 'Nhìn xa 6 m trong 20 giây', content: 'Thả lỏng mắt, chớp mắt vài lần rồi làm tiếp.', vibrate: EYE_VIBRATE,
}

// Alarms set by version 1 have only the phase as param, by 3.0 no exercise.
export function messageFor(param) {
  const [phase, minutes = '50', next = 'break', nextMinutes = '10', auto = phase === 'work' ? '1' : '0', vibrate = '5', move = '-1'] =
    String(param).split(',')
  const message = (title, content) => ({ title, content, vibrate: Number(vibrate) })
  if (phase !== 'work') {
    return message('Hết giờ nghỉ', auto === '1'
      ? `Phiên ${nextMinutes} phút đã bắt đầu.` : 'Mở Dev Focus để bắt đầu phiên mới.')
  }
  const rest = next === 'long' ? 'Nghỉ dài' : 'Nghỉ'
  const id = Number(move)
  if (isRoutine(id)) {
    const routine = `${ROUTINES[id].name.toLowerCase()} ${Math.round(routineSeconds(id) / 60)} phút`
    return message(`Xong ${minutes} phút`, auto === '1'
      ? `${rest} ${nextMinutes} phút. Mở Dev Focus để tập ${routine}.`
      : `Mở Dev Focus để ${rest.toLowerCase()} ${nextMinutes} phút và tập ${routine}.`)
  }
  return message(`Xong ${minutes} phút`, auto === '1'
    ? `Đứng dậy, vươn vai, uống nước. ${rest} ${nextMinutes} phút.`
    : `Đứng dậy, vươn vai. Mở Dev Focus để ${rest.toLowerCase()} ${nextMinutes} phút.`)
}

function cleanConfig(cfg) {
  const out = { ...DEFAULTS }
  for (const key of Object.keys(LIMITS)) {
    const { min, max } = LIMITS[key]
    if (Number.isFinite(cfg[key])) out[key] = Math.min(max, Math.max(min, Math.round(cfg[key])))
  }
  for (const key of ['autoBreak', 'autoWork', 'move', 'eye']) if (typeof cfg[key] === 'boolean') out[key] = cfg[key]
  if (Number.isInteger(cfg.areas) && cfg.areas > 0 && cfg.areas <= ALL_AREAS) out.areas = cfg.areas
  return out
}

// Fields added in 3.1; earlier saves do not have them.
function cleanMoves(s) {
  const moves = {}
  if (s.moves && typeof s.moves === 'object') {
    for (const key of Object.keys(s.moves)) if (Number.isInteger(s.moves[key]) && s.moves[key] > 0) moves[key] = s.moves[key]
  }
  const count = (n, fallback) => (Number.isInteger(n) && n >= 0 ? n : fallback)
  return { moves, routine: isRoutine(s.routine) ? s.routine : -1, breakNo: count(s.breakNo, 0), moved: count(s.moved, -1) }
}

const LEGACY_TOTAL = { work: 50 * MIN, break: 10 * MIN }

// Version 1 saved { phase, status, end, left, day, count } for a fixed 50/10 timer.
function migrate(old, now) {
  const s = { ...initialState(now), ...legacyHistory(old.day, old.count, 50, OTHER) }
  if (old.status === 'idle') return s
  return {
    ...s, phase: old.phase, status: old.status, end: old.end || 0, left: old.left || 0, total: LEGACY_TOTAL[old.phase],
  }
}

// A missing or damaged save starts fresh.
export function parseState(text, now) {
  const fresh = initialState(now)
  try {
    const s = JSON.parse(text)
    const valid = s && ['work', 'break', 'long'].includes(s.phase)
      && (s.status === 'idle' || (s.status === 'running' && s.end > 0) || (s.status === 'paused' && s.left > 0))
    if (!valid) return fresh
    if (s.v !== 2) return LEGACY_TOTAL[s.phase] ? migrate(s, now) : fresh
    return { ...fresh, ...s, cfg: cleanConfig(s.cfg || {}), ...cleanMoves(s) }
  } catch (e) {
    return fresh
  }
}
