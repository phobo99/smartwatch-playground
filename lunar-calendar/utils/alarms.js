// Sets the watch alarms that wake app-service/remind.js.
import { cancel, getAllAlarms, REPEAT_ONCE, set } from '@zos/alarm'
import { queryPermission, requestPermission } from '@zos/app'
import { anyOn, planReminders } from './reminders.js'
import {
  loadCalls, loadMine, loadPlan, loadPrep, loadSettings, savePlan, todayJd,
} from './store.js'

const PERMISSIONS = ['device:os.alarm', 'device:os.notification']
const DENIED = 0

export const isAllowed = () => queryPermission({ permissions: PERMISSIONS }).every((r) => r !== DENIED)

export function askPermission(onAnswer) {
  if (!isAllowed()) requestPermission({ permissions: PERMISSIONS, callback: onAnswer })
}

/** Replaces all alarms of this app. Skipped when nothing changed since the last time today. */
export function syncAlarms(force) {
  const today = todayJd()
  const settings = loadSettings()
  const mine = loadMine()
  const extra = { prep: loadPrep(), people: loadCalls() }
  // Ticks are not part of it: the reminder leaves out ticked items when it fires.
  const sig = JSON.stringify([today, settings, mine, extra])
  const saved = loadPlan()
  if (!anyOn(settings) && !(saved && saved.count)) return
  if (!force && saved && saved.sig === sig && !saved.failed) return
  if (!isAllowed()) return

  const plan = planReminders(today, Date.now(), settings, mine, extra)
  const texts = {}
  const notes = {}
  plan.forEach(({ time, text, note }) => {
    texts[time] = text
    notes[time] = note
  })
  const until = plan.length ? plan[plan.length - 1].time : 0
  // Until every alarm is set the plan counts as failed, so an interrupted run is repeated.
  const record = { sig, texts, notes, count: plan.length, failed: plan.length, until }
  savePlan(record)
  getAllAlarms().forEach((id) => cancel(id))
  // Id 0 means the alarm was not created.
  record.failed = plan.filter(({ time }) => !set({
    url: 'app-service/remind', time, param: `${time}`, repeat_type: REPEAT_ONCE, store: true,
  })).length
  savePlan(record)
}
