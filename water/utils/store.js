// The saved state, shared by the pages, the swipe widget and the reminder service,
// and the alarms that wake the service.
import { cancel, getAllAlarms, REPEAT_ONCE, set } from '@zos/alarm'
import { queryPermission, requestPermission } from '@zos/app'
import { LocalStorage } from '@zos/storage'
import { parseState, planReminders } from './water.js'

const KEY = 'water.v1'
// { times: [ms] planned, failed: how many the watch refused, denied: no permission }
const PLAN = 'water.alarms.v1'
const PERMISSIONS = ['device:os.alarm', 'device:os.notification']
export const SERVICE = 'app-service/remind'

let state

// A LocalStorage instance keeps what it read in memory, so only a new one sees what
// another page, the widget or the service has saved.
export function load() {
  state = parseState(new LocalStorage().getItem(KEY, ''), Date.now())
  return state
}

const save = () => new LocalStorage().setItem(KEY, JSON.stringify(state))

export function loadPlan() {
  try {
    const p = JSON.parse(new LocalStorage().getItem(PLAN, ''))
    if (p && Array.isArray(p.times) && p.times.every(Number.isFinite)) return { failed: 0, denied: false, ...p }
  } catch (e) {
    // fall through
  }
  return { times: [], failed: 0, denied: false }
}

const savePlan = (p) => new LocalStorage().setItem(PLAN, JSON.stringify(p))

// 0: not authorized
export const isAllowed = () => queryPermission({ permissions: PERMISSIONS }).every((r) => r !== 0)

const same = (a, b) => a.length === b.length && a.every((t, i) => t === b[i])

// Makes the watch alarms match planReminders(). Skipped when nothing changed.
// The service passes allowed: it was woken by one of the alarms.
export function syncAlarms(now, { allowed, force } = {}) {
  const want = planReminders(state, now)
  const saved = loadPlan()
  const left = saved.times.filter((t) => t > now)
  if (!force && same(want, left) && !saved.failed && !saved.denied) return saved
  if (!(allowed || isAllowed())) {
    const plan = { times: [], failed: 0, denied: want.length > 0 }
    savePlan(plan)
    return plan
  }
  // After a reminder rang, only new ones at the end are missing.
  const extend = !force && !saved.failed && !saved.denied && left.length > 0 && same(left, want.slice(0, left.length))
  if (!extend) getAllAlarms().forEach((id) => cancel(id))
  const fresh = extend ? want.slice(left.length) : want
  // Counts as failed until every alarm is set, so an interrupted run is repeated.
  savePlan({ times: want, failed: fresh.length, denied: false })
  const failed = fresh.filter((time) => !set({
    url: SERVICE, time: Math.ceil(time / 1000), param: `${time}`, repeat_type: REPEAT_ONCE, store: true,
  })).length
  const plan = { times: want, failed, denied: false }
  savePlan(plan)
  return plan
}

// For a page or widget just opened: re-sets the alarms if the watch lost them.
export function open() {
  load()
  const now = Date.now()
  const lost = state.cfg.remind && loadPlan().times.some((t) => t > now) && !getAllAlarms().length
  syncAlarms(now, { force: lost })
  return state
}

// Runs one of the actions of water.js on what is saved now.
export function act(action, arg) {
  const now = Date.now()
  load()
  state = action(state, now, arg)
  save()
  syncAlarms(now)
  return state
}

// Asks once when reminders are on but not allowed; onDone runs after the answer.
export function askPermission(onDone) {
  if (!state || !state.cfg.remind || isAllowed()) return
  requestPermission({
    permissions: PERMISSIONS,
    callback() {
      load()
      syncAlarms(Date.now())
      onDone()
    },
  })
}
