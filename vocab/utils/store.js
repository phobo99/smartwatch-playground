// The saved state, shared by the page, the swipe widget and the reminder service.
import { cancel, getAllAlarms, REPEAT_ONCE, set } from '@zos/alarm'
import { queryPermission, requestPermission } from '@zos/app'
import { LocalStorage } from '@zos/storage'
import { answer, nextCard, nextRemind, parseState, setAlarmState, setRemind } from './srs.js'

const KEY = 'state.v1'
const PERMISSIONS = ['device:os.alarm', 'device:os.notification']
export const SERVICE = 'app-service/remind'

// A LocalStorage instance keeps what it read in memory, so each read uses a new one
// to see what the widget or another page saved.
export const load = () => parseState(new LocalStorage().getItem(KEY, ''))

export function save(s) {
  new LocalStorage().setItem(KEY, JSON.stringify(s))
  return s
}

// fn(state, now) returns the new state.
export const act = (fn) => save(fn(load(), Date.now()))

// Grades the card the user saw. Dropped when another screen already answered it.
export function grade(key, right) {
  const now = Date.now()
  const s = load()
  const next = nextCard(s, now)
  return next && next.key === key ? save(answer(s, now, key, right)) : s
}

const granted = () => queryPermission({ permissions: PERMISSIONS }).every((r) => r === 2)

// One alarm for the next reminder; the service sets the one after it.
// `trusted` skips the permission check (the service only runs when it was allowed).
export function armReminder(s, now, trusted) {
  getAllAlarms().forEach((id) => cancel(id))
  const { on, at } = s.cfg.remind
  if (!on) return setAlarmState(s, 'off')
  if (!trusted && !granted()) return setAlarmState(s, 'denied')
  const id = set({ url: SERVICE, time: Math.floor(nextRemind(at, now) / 1000), repeat_type: REPEAT_ONCE, param: 'remind', store: true })
  return setAlarmState(s, id ? 'ok' : 'failed')
}

// For a page just opened: repairs a lost or old alarm.
export const refreshReminder = () => act((s, now) => armReminder(s, now))

// Turns the reminder on or off, asking for permission when needed. done(state) after.
export function switchReminder(on, done) {
  const s = act((st) => setRemind(st, { on }))
  if (!on || granted()) return done(act((st, now) => armReminder(st, now)))
  let finished = false
  const finish = (ok) => {
    if (finished) return
    finished = true
    done(act((st, now) => (ok ? armReminder(st, now, true) : setAlarmState(st, 'denied'))))
  }
  const result = requestPermission({
    permissions: PERMISSIONS,
    callback: (answers) => finish(Array.isArray(answers) && answers.length > 0 && answers.every((r) => r === 2)),
  })
  // 0: the user is asked and the callback follows, 1: cannot be asked, 2: already allowed.
  if (result === 1) finish(false)
  else if (result === 2) finish(true)
  else if (!finished) done(s)
}
