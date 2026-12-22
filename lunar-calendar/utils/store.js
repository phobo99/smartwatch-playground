import { Time } from '@zos/sensor'
import { LocalStorage } from '@zos/storage'
import { julianDay } from './calendar.js'
import { callsText, parseCalls } from './calls.js'
import { parseMine } from './events.js'
import { parsePrep, parseTicks, prepText, ticksText } from './prep.js'
import { parseSettings } from './reminders.js'

// A new instance each time: one instance caches, and the widget and the pages both write.
const read = (key) => new LocalStorage().getItem(key, '')
const write = (key, value) => new LocalStorage().setItem(key, value)

export const loadMine = () => parseMine(read('events'))
export const saveMine = (mine) => write('events', JSON.stringify(mine))
export const loadSettings = () => parseSettings(read('reminders'))
export const saveSettings = (settings) => write('reminders', JSON.stringify(settings))
// Added in 3.1; each holds { v: 1, ... }.
export const loadPrep = () => parsePrep(read('prep'))
export const savePrep = (prep) => write('prep', prepText(prep))
export const loadTicks = () => parseTicks(read('ticks'))
export const saveTicks = (ticks) => write('ticks', ticksText(ticks))
export const loadCalls = () => parseCalls(read('calls'))
export const saveCalls = (people) => write('calls', callsText(people))

// { sig, texts: { [time]: text }, notes: { [time]: note }, count, failed, until } of the alarms now set, or null.
export function loadPlan() {
  try {
    return JSON.parse(read('plan'))
  } catch (e) {
    return null
  }
}
export const savePlan = (plan) => write('plan', JSON.stringify(plan))

const time = new Time()
export const todayJd = () => julianDay(time.getDate(), time.getMonth(), time.getFullYear())
export const currentHour = () => time.getHours()

// Pages are rebuilt when the user comes back, so what they showed is kept here.
export const session = () => getApp()._options.globalData

/** What home, the widget and "Việc hôm nay" need besides the events. */
export const loadExtra = () => ({ prep: loadPrep(), ticks: loadTicks(), people: loadCalls() })
