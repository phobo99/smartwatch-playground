// Leitner boxes, the daily queue and the statistics. Pure functions, no @zos imports.
//
// State (key 'state.v1'):
//   cfg:    { decks: [enabled deck ids], perDay: new cards a day, remind: { on, at: minute of the day } }
//   cards:  { 'it:12': [box, due day number, order of the last answer] }  (only cards seen once)
//   days:   { 'YYYY-MM-DD': [new cards, right, wrong] }  (last HISTORY_DAYS days)
//   streak: { last: day, run, best }   days in a row with at least one answer
//   seq:    answers so far, gives the order of the last answer of each card
//   alarm:  'ok' | 'off' | 'denied' | 'failed'   state of the daily reminder
import { DECKS, cardKey, deckById, splitKey } from './decks.js'

export const VERSION = 1
// Days until the next review after a right answer, by the box the card moves to.
export const INTERVALS = [0, 1, 3, 7, 14, 30, 60]
export const MAX_BOX = INTERVALS.length - 1
export const MASTERED_BOX = 4
export const HISTORY_DAYS = 30
export const LIMITS = { perDay: { min: 0, max: 30, step: 5 }, hour: { min: 0, max: 23 }, minute: { step: 15 } }

const pad = (n) => (n < 10 ? `0${n}` : `${n}`)
export function dayKey(ms) {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
// Calendar days since 1970 in local time, so a clock change does not move a due date.
export function dayNum(ms) {
  const d = new Date(ms)
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000)
}
export const keyOfNum = (n) => {
  const d = new Date(n * 86400000)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}
const numOfKey = (key) => {
  const [y, m, d] = key.split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / 86400000)
}
export const shiftDay = (key, by) => keyOfNum(numOfKey(key) + by)

export function initialState() {
  return {
    v: VERSION,
    cfg: { decks: DECKS.map((d) => d.id), perDay: 10, remind: { on: false, at: 20 * 60 } },
    cards: {}, days: {}, streak: { last: '', run: 0, best: 0 }, seq: 0, alarm: 'off',
  }
}

// ---- Reading saved data: never trust it ----

const isInt = (n, min, max) => Number.isInteger(n) && n >= min && n <= max
const isDay = (key) => typeof key === 'string' && /^\d{4}-\d\d-\d\d$/.test(key)

export function parseState(text) {
  const s = initialState()
  let saved
  try { saved = JSON.parse(text) } catch (e) { return s }
  if (!saved || typeof saved !== 'object') return s
  const cfg = saved.cfg || {}
  if (Array.isArray(cfg.decks)) s.cfg.decks = DECKS.map((d) => d.id).filter((id) => cfg.decks.includes(id))
  if (isInt(cfg.perDay, LIMITS.perDay.min, LIMITS.perDay.max)) s.cfg.perDay = cfg.perDay
  if (cfg.remind && typeof cfg.remind === 'object') {
    s.cfg.remind = { on: cfg.remind.on === true, at: isInt(cfg.remind.at, 0, 1439) ? cfg.remind.at : s.cfg.remind.at }
  }
  for (const [key, value] of Object.entries(saved.cards || {})) {
    const at = splitKey(key)
    if (!at || !deckById(at.deck) || !Array.isArray(value)) continue
    const [box, due, seq] = value
    if (isInt(box, 0, MAX_BOX) && isInt(due, 0, 1e6) && isInt(seq, 0, 1e9)) s.cards[key] = [box, due, seq]
  }
  for (const [key, value] of Object.entries(saved.days || {})) {
    if (isDay(key) && Array.isArray(value) && value.length === 3 && value.every((n) => isInt(n, 0, 1e6))) s.days[key] = value
  }
  const st = saved.streak || {}
  if (isDay(st.last) && isInt(st.run, 1, 1e6) && isInt(st.best, 1, 1e6)) s.streak = { last: st.last, run: st.run, best: st.best }
  if (isInt(saved.seq, 0, 1e9)) s.seq = saved.seq
  if (['ok', 'off', 'denied', 'failed'].includes(saved.alarm)) s.alarm = saved.alarm
  return s
}

// ---- The queue ----

const deckOf = (key) => key.slice(0, key.indexOf(':'))
const enabled = (s) => DECKS.filter((d) => s.cfg.decks.includes(d.id))
const today = (s, now) => s.days[dayKey(now)] || [0, 0, 0]

const byOrder = (s) => (a, b) => s.cards[a][1] - s.cards[b][1] || s.cards[a][2] - s.cards[b][2]

// Cards to review today, the most overdue first, the ones answered last at the end.
export function dueKeys(s, now) {
  const day = dayNum(now)
  return Object.keys(s.cards)
    .filter((key) => s.cfg.decks.includes(deckOf(key)) && s.cards[key][1] <= day)
    .sort(byOrder(s))
}

const unseenIn = (s, deck) => {
  let seen = 0
  for (let i = 0; i < deck.count; i++) if (s.cards[cardKey(deck.id, i)]) seen++
  return deck.count - seen
}

export const unseenCount = (s) => enabled(s).reduce((n, d) => n + unseenIn(s, d), 0)
export const newLeft = (s, now) => Math.min(Math.max(0, s.cfg.perDay - today(s, now)[0]), unseenCount(s))

// Takes the decks in turn, each from its first card not seen yet.
export function nextNewKey(s) {
  const open = enabled(s).filter((d) => unseenIn(s, d) > 0)
  if (!open.length) return null
  const started = Object.keys(s.cards).length
  const deck = open[started % open.length]
  for (let i = 0; i < deck.count; i++) if (!s.cards[cardKey(deck.id, i)]) return cardKey(deck.id, i)
  return null
}

// The card to show: { key, kind: 'review' | 'new' | 'extra' } or null.
// 'extra' is practice once the day is done: the learned card seen longest ago.
export function nextCard(s, now) {
  const due = dueKeys(s, now)
  const fresh = newLeft(s, now) > 0 ? nextNewKey(s) : null
  // A card just answered wrong waits for one other card, if there is one.
  const justMissed = due.length && s.cards[due[0]][2] === s.seq
  if (justMissed && due.length > 1) return { key: due[1], kind: 'review' }
  if (justMissed && fresh) return { key: fresh, kind: 'new' }
  if (due.length) return { key: due[0], kind: 'review' }
  if (fresh) return { key: fresh, kind: 'new' }
  const learned = Object.keys(s.cards).filter((key) => s.cfg.decks.includes(deckOf(key))).sort((a, b) => s.cards[a][2] - s.cards[b][2])
  return learned.length ? { key: learned[0], kind: 'extra' } : null
}

export const counts = (s, now) => ({ review: dueKeys(s, now).length, fresh: newLeft(s, now) })

// ---- Answering ----

function withStreak(streak, day) {
  if (day <= streak.last) return streak
  const run = streak.last === shiftDay(day, -1) ? streak.run + 1 : 1
  return { last: day, run, best: Math.max(run, streak.best) }
}

export function answer(s, now, key, right) {
  const day = dayNum(now)
  const old = s.cards[key]
  let box
  let due
  if (old && old[1] > day) {
    // Extra practice: a right answer keeps the plan, a wrong one brings the card back today.
    ;[box, due] = right ? old : [0, day]
  } else {
    box = right ? Math.min(MAX_BOX, (old ? old[0] : 0) + 1) : 0
    due = day + INTERVALS[box]
  }
  const seq = s.seq + 1
  const todayKey = dayKey(now)
  const [fresh, good, bad] = today(s, now)
  const oldest = shiftDay(todayKey, 1 - HISTORY_DAYS)
  const days = {}
  for (const k of Object.keys(s.days)) if (k >= oldest) days[k] = s.days[k]
  days[todayKey] = [fresh + (old ? 0 : 1), good + (right ? 1 : 0), bad + (right ? 0 : 1)]
  return { ...s, seq, cards: { ...s.cards, [key]: [box, due, seq] }, days, streak: withStreak(s.streak, todayKey) }
}

// ---- Settings ----

export function toggleDeck(s, id) {
  const on = s.cfg.decks.includes(id)
  const decks = DECKS.map((d) => d.id).filter((d) => (d === id ? !on : s.cfg.decks.includes(d)))
  return { ...s, cfg: { ...s.cfg, decks } }
}

export function stepPerDay(s, by) {
  const { min, max, step } = LIMITS.perDay
  return { ...s, cfg: { ...s.cfg, perDay: Math.max(min, Math.min(max, s.cfg.perDay + by * step)) } }
}

export const setRemind = (s, remind) => ({ ...s, cfg: { ...s.cfg, remind: { ...s.cfg.remind, ...remind } } })

// unit: 'hour' | 'minute'. Hours wrap around the day, minutes around the hour.
export function stepRemind(s, unit, by) {
  const { at } = s.cfg.remind
  const hour = Math.floor(at / 60)
  const minute = Math.floor((at % 60) / LIMITS.minute.step) * LIMITS.minute.step
  const next = unit === 'hour' ? ((hour + by + 24) % 24) * 60 + minute : hour * 60 + ((minute + by * LIMITS.minute.step + 60) % 60)
  return setRemind(s, { at: next })
}

export const setAlarmState = (s, alarm) => (s.alarm === alarm ? s : { ...s, alarm })

// Next moment the reminder rings, after `now`.
export function nextRemind(at, now) {
  const d = new Date(now)
  const time = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(at / 60), at % 60).getTime()
  return time > now + 30000 ? time : new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, Math.floor(at / 60), at % 60).getTime()
}

// ---- Statistics ----

export const currentStreak = (s, now) => (s.streak.last >= shiftDay(dayKey(now), -1) ? s.streak.run : 0)

export function lastDays(s, now, n) {
  const key = dayKey(now)
  return Array.from({ length: n }, (_, i) => {
    const day = shiftDay(key, i + 1 - n)
    const [fresh, right, wrong] = s.days[day] || [0, 0, 0]
    return { day, fresh, right, wrong }
  })
}

export function stats(s, now) {
  const all = Object.values(s.cards)
  const week = lastDays(s, now, 7)
  const right = week.reduce((n, d) => n + d.right, 0)
  const total = right + week.reduce((n, d) => n + d.wrong, 0)
  const [, doneRight, doneWrong] = today(s, now)
  return {
    seen: all.length,
    learned: all.filter(([box]) => box >= 1).length,
    mastered: all.filter(([box]) => box >= MASTERED_BOX).length,
    ...counts(s, now),
    done: doneRight + doneWrong,
    streak: currentStreak(s, now),
    best: s.streak.best,
    accuracy: total ? Math.round((100 * right) / total) : null,
    week,
  }
}

export function deckProgress(s, deck) {
  let seen = 0
  let learned = 0
  for (let i = 0; i < deck.count; i++) {
    const c = s.cards[cardKey(deck.id, i)]
    if (c) seen++
    if (c && c[0] >= 1) learned++
  }
  return { seen, learned, on: s.cfg.decks.includes(deck.id) }
}

// What the daily reminder says, or null when there is nothing to do today.
export function reminderText(s, now) {
  const { review, fresh } = counts(s, now)
  if (!review && !fresh) return null
  const parts = [review && `${review} thẻ cần ôn`, fresh && `${fresh} thẻ mới`].filter(Boolean)
  const streak = currentStreak(s, now)
  const keep = streak && s.streak.last !== dayKey(now) ? ` Giữ chuỗi ${streak} ngày nhé!` : ''
  return { title: 'Từ vựng', content: `Hôm nay: ${parts.join(', ')}.${keep}` }
}
