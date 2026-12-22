// The daily reminder: when the alarms go off and what they say. No @zos imports.
import { dayKey, shortName, todayList } from './habits.js'

// Alarms set ahead. Each one that goes off sets the one CHAIN_DAYS later, so the chain
// keeps going with the app closed; opening the app sets it up again from scratch.
export const CHAIN_DAYS = 14
const pad = (n) => (n < 10 ? `0${n}` : `${n}`)
export const timeText = ({ hour, minute }) => `${pad(hour)}:${pad(minute)}`

// Alarm times in seconds: the next `count` days at hour:minute, starting after now.
export function reminderTimes({ hour, minute }, now, count = CHAIN_DAYS) {
  const d = new Date(now)
  d.setHours(hour, minute, 0, 0)
  if (d.getTime() <= now + 30000) d.setDate(d.getDate() + 1)
  return Array.from({ length: count }, (_, i) => {
    const t = new Date(d.getTime())
    t.setDate(t.getDate() + i)
    return Math.round(t.getTime() / 1000)
  })
}

// Same clock time `days` later.
export function laterTime(time, days) {
  const d = new Date(time * 1000)
  d.setDate(d.getDate() + days)
  return Math.round(d.getTime() / 1000)
}

export const alarmParam = (time, days) => `${time},${days}`
export function parseParam(param) {
  const [time, days] = String(param).split(',').map(Number)
  return { time: time > 0 ? time : 0, days: days > 0 && days <= CHAIN_DAYS ? days : 0 }
}

const itemText = ({ habit, value, target }) =>
  (habit.unit ? `${shortName(habit)} ${value}/${target}` : shortName(habit))

// null when there is nothing left to do today.
export function messageFor(s, now) {
  if (!s.active.length) return null
  const left = todayList(s, dayKey(now)).filter((h) => !h.done)
  if (!left.length) return null
  return {
    title: left.length === s.active.length ? 'Chưa làm thói quen nào' : `Còn ${left.length} thói quen`,
    content: `${left.map(itemText).join(', ')}. Vẫn kịp trước khi hết ngày!`,
  }
}
