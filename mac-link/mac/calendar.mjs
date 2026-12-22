// Today's meetings from macOS Calendar, read-only, through mac/calendar.jxa.js.
//   node mac/calendar.mjs     run once in Terminal: macOS asks for Calendar access the first time
import { execFile } from 'node:child_process'
import path from 'node:path'
import { cleanText } from '../utils/shared.js'

const HELPER = path.join(import.meta.dirname, 'calendar.jxa.js')
const TTL = 60000
const MAX = 6
const STATUSES = ['ok', 'undecided', 'denied', 'restricted', 'write_only']

// The first run waits for the user to answer macOS's prompt, so allow it time.
export const runHelper = () => new Promise((resolve, reject) => {
  execFile('osascript', ['-l', 'JavaScript', HELPER], { timeout: 90000 }, (err, stdout) =>
    (err ? reject(err) : resolve(String(stdout))))
})

// Keeps only title, start and end of timed events that have not ended yet.
export function parseCalendar(text, now) {
  let data
  try {
    data = JSON.parse(text)
  } catch {
    return { status: 'error', events: [] }
  }
  const status = data && STATUSES.includes(data.status) ? data.status : 'error'
  const events = (status === 'ok' && Array.isArray(data.events) ? data.events : [])
    .filter((e) => e && Number.isFinite(e.start) && Number.isFinite(e.end) && e.end > now)
    .sort((a, b) => a.start - b.start)
    .slice(0, MAX)
    .map((e) => ({ title: cleanText(e.title).slice(0, 40) || '(không tên)', start: e.start, end: e.end }))
  return { status, events }
}

// Answers at once with the last result, and reads again in the background when it is old.
export function makeCalendar(run = runHelper, ttl = TTL) {
  let last = { status: 'loading', events: [] }
  let at = 0
  let pending = null
  const refresh = () => {
    pending = run()
      .then((text) => parseCalendar(text, Date.now()), () => ({ status: 'error', events: [] }))
      .then((result) => {
        last = result
        at = Date.now()
        pending = null
        return result
      })
    return pending
  }
  return {
    get(now = Date.now()) {
      if (!pending && now - at > ttl) refresh()
      // Meetings that ended since the last read drop out.
      return { status: last.status, events: last.events.filter((e) => e.end > now) }
    },
    refresh: () => pending || refresh(),
  }
}

if (import.meta.main) {
  const text = await runHelper().catch((err) => JSON.stringify({ status: 'error', message: err.message }))
  console.log(JSON.stringify(parseCalendar(text, Date.now()), null, 2))
}
