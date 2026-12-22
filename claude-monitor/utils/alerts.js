// Decides when to buzz. Pure: the page keeps `memory` and does the buzzing.
export const ALERTS_KEY = 'alerted'
const SAME_WINDOW = 60000
const NAMES = { five_hour: '5 giờ', seven_day: '7 ngày' }

// ts changes each time a state begins, so one wait gives one key.
const keysOf = (sessions, state) => sessions.filter((s) => s.state === state).map((s) => `${s.id}:${s.ts}`)

// memory: { waiting, done: keys seen last time, missing right after the page opened
//           usage: { five_hour: [resetsAt, limit already announced], seven_day } }
export function checkAlerts(memory, { usage, sessions }, settings, now) {
  const next = {
    waiting: keysOf(sessions, 'waiting'), done: keysOf(sessions, 'done'), usage: { ...memory.usage },
  }
  const messages = []
  // Right after opening, the user is already looking: remember, but do not buzz.
  const report = (state, text) => {
    if (!memory[state]) return
    sessions.forEach((s) => {
      if (s.state === state && memory[state].indexOf(`${s.id}:${s.ts}`) < 0) messages.push(`${s.project} ${text}`)
    })
  }
  if (settings.onWaiting) report('waiting', 'đang chờ bạn')
  if (settings.onDone) report('done', 'đã xong')

  Object.keys(NAMES).forEach((key) => {
    const window = usage && usage[key]
    const limit = settings[key]
    if (!limit || !window || window.resetsAt <= now || window.percent < limit) return
    const told = next.usage[key]
    if (told && Math.abs(told[0] - window.resetsAt) <= SAME_WINDOW && told[1] >= limit) return
    next.usage[key] = [window.resetsAt, limit]
    messages.push(`Usage ${NAMES[key]}: ${Math.floor(window.percent)}%`)
  })
  return { memory: next, messages }
}

export function parseAlerted(text) {
  try {
    return JSON.parse(text) || {}
  } catch (e) {
    return {}
  }
}
