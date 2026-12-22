// The saved state shared by the pages, the swipe widget and the service, plus the alarms.
import { cancel, getAllAlarms, REPEAT_ONCE, set } from '@zos/alarm'
import { queryPermission, requestPermission } from '@zos/app'
import { LocalStorage } from '@zos/storage'
import { KEY, parseState, settle } from './habits.js'
import { alarmParam, laterTime, reminderTimes } from './remind.js'

const PLAN_KEY = 'alarms.v1'
const PERMISSIONS = ['device:os.alarm', 'device:os.notification']
const SERVICE = 'app-service/remind'

// A LocalStorage instance keeps what it read in memory, so each read uses a new one
// to see what another page, the widget or the service saved.
export function load(now = Date.now()) {
  return settle(parseState(new LocalStorage().getItem(KEY, ''), now), now)
}

export function act(action, arg) {
  const now = Date.now()
  const state = action(load(now), now, arg)
  new LocalStorage().setItem(KEY, JSON.stringify(state))
  return state
}

// ---- Permission ----

const DENIED = 0 // 1 is unknown, 2 granted
export const isAllowed = () => queryPermission({ permissions: PERMISSIONS }).every((r) => r !== DENIED)

// onAnswer(allowed) is called once, now or after the user answered.
export function askPermission(onAnswer) {
  if (isAllowed()) {
    onAnswer(true)
    return
  }
  let answered = false
  const answer = () => {
    if (answered) return
    answered = true
    onAnswer(isAllowed())
  }
  const result = requestPermission({ permissions: PERMISSIONS, callback: answer })
  if (result !== 0) answer() // 0: the user is being asked; else nothing to ask
}

// ---- Alarms ----

// { sig, count, error: '' | 'denied' | 'refused' }
export function loadPlan() {
  try {
    const plan = JSON.parse(new LocalStorage().getItem(PLAN_KEY, ''))
    if (plan && typeof plan.sig === 'string') return plan
  } catch (e) {
    // fall through
  }
  return { sig: 'off', count: 0, error: '' }
}

const savePlan = (plan) => new LocalStorage().setItem(PLAN_KEY, JSON.stringify(plan))
const clearAlarms = () => getAllAlarms().forEach((id) => cancel(id))
const signature = ({ on, hour, minute }) => (on ? `${hour}:${minute}` : 'off')

function setChain(times) {
  const days = times.length
  return times.findIndex((time) =>
    !set({ url: SERVICE, time, param: alarmParam(time, days), repeat_type: REPEAT_ONCE, store: true }))
}

// Replaces this app's alarms. Skipped when the reminder did not change and alarms are left.
export function syncAlarms(force) {
  const { reminder } = load()
  const sig = signature(reminder)
  const plan = loadPlan()
  if (!force && plan.sig === sig && !plan.error && (sig === 'off' || getAllAlarms().length)) return plan
  clearAlarms()
  let next = { sig, count: 0, error: '' }
  if (reminder.on && !isAllowed()) next.error = 'denied'
  else if (reminder.on) {
    let times = reminderTimes(reminder, Date.now())
    const failed = setChain(times)
    if (failed >= 0) {
      // The watch takes fewer alarms: a shorter chain that still renews itself.
      clearAlarms()
      times = times.slice(0, failed)
      if (setChain(times) >= 0) times = []
    }
    next = { sig, count: times.length, error: times.length ? '' : 'refused' }
  }
  savePlan(next)
  return next
}

// From the service: one alarm, `days` after the one that just went off.
export function extendChain(time, days) {
  return set({ url: SERVICE, time: laterTime(time, days), param: alarmParam(laterTime(time, days), days), repeat_type: REPEAT_ONCE, store: true })
}
