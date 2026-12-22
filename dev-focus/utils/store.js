// The saved state, shared by every page and the swipe widget, and its alarms.
import { cancel, getAllAlarms, REPEAT_ONCE, set } from '@zos/alarm'
import { queryPermission, requestPermission } from '@zos/app'
import { LocalStorage } from '@zos/storage'
import { setEyeAlarm } from './eye-alarm.js'
import { alarmsFor, CHAIN, eyeTimeFor, parseState, settle } from './pomodoro.js'

const KEY = 'state'
const PERMISSIONS = ['device:os.alarm', 'device:os.notification']

let state

// A LocalStorage instance keeps what it read in memory, so only a new one sees what
// another page or the widget has saved.
function read(now) {
  const text = new LocalStorage().getItem(KEY, '')
  const saved = parseState(text, now)
  state = settle(saved, now)
  if (state !== saved) write()
}

function write() {
  new LocalStorage().setItem(KEY, JSON.stringify(state))
}

const clearAlarms = () => getAllAlarms().forEach((id) => cancel(id))

// Sets alarms in order and stops at the first one the watch refuses (id 0).
function setAlarms(plan) {
  const failed = plan.findIndex(({ time, param }) =>
    !set({ url: 'app-service/phase-end', time, param, repeat_type: REPEAT_ONCE, store: true }))
  return failed < 0 ? plan.length : failed
}

// Phase alarms come first. The 20-20-20 reminder uses one more alarm at most; when the
// watch has no room left, the auto chain gives up its last phase for it, never the first.
function syncAlarms(now) {
  clearAlarms()
  let plan = alarmsFor(state)
  const done = setAlarms(plan)
  if (done > 0 && done < plan.length) {
    // Fewer alarms than planned: end the chain at the last one that works.
    state = { ...state, chain: done - 1 }
    clearAlarms()
    plan = alarmsFor(state)
    setAlarms(plan)
  }
  state = { ...state, noAlarm: plan.length > 0 && done === 0 }
  if (state.noAlarm) return
  const eye = eyeTimeFor(state, now)
  if (!eye || setEyeAlarm(eye) || plan.length < 2 || eye > plan[plan.length - 2].time * 1000) return
  state = { ...state, chain: Math.min(state.chain, plan.length - 2) }
  clearAlarms()
  setAlarms(alarmsFor(state))
  const later = eyeTimeFor(state, now)
  if (later) setEyeAlarm(later)
}

// Phase alarms plus the eye alarm.
const wanted = (now) => alarmsFor(state).length + (eyeTimeFor(state, now) ? 1 : 0)

export function load() {
  read(Date.now())
  return state
}

// For a page the user just opened: also renews the auto chain and repairs lost alarms.
export function open() {
  const now = Date.now()
  read(now)
  if (state.status === 'running' && (state.chain < CHAIN || state.noAlarm || getAllAlarms().length < wanted(now))) {
    state = { ...state, chain: CHAIN }
    syncAlarms(now)
    write()
  }
  return state
}

const phaseOf = (s) => `${s.phase} ${s.status} ${s.end}`

// Runs one of the pure actions on what is saved now. When `seen` is given and the timer
// has moved on since it was drawn, the tap was meant for something else and is dropped.
export function act(action, arg, seen) {
  const now = Date.now()
  read(now)
  if (seen && phaseOf(seen) !== phaseOf(state)) return state
  state = action(state, now, arg)
  syncAlarms(now)
  write()
  return state
}

// Called while a screen is visible. Cheap unless a phase ended.
export function tick() {
  const now = Date.now()
  if (settle(state, now) !== state) read(now)
  return state
}

export function askPermissions(onGranted) {
  // 0: not authorized, 2: authorized
  if (!queryPermission({ permissions: PERMISSIONS }).some((r) => r === 0)) return
  requestPermission({
    permissions: PERMISSIONS,
    callback() {
      act((s) => s)
      onGranted()
    },
  })
}
