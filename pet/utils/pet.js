// The pet's rules: pure functions, no @zos imports.
// A day record: { steps, goal, sleep, stand, standGoal, rest, meals: [minute], plays: [minute] }
// sleep, stand and rest are null when the watch has no data.

export const VERSION = 1
export const HISTORY_DAYS = 60
export const NAME = 'Bông'
export const MOODS = ['happy', 'normal', 'sleepy', 'sad', 'excited', 'sleeping']
export const MEAL_GAP = 90 // minutes between two meals that count
export const PLAY_GAP = 20
export const MAX_MEALS = 4
export const MAX_PLAYS = 6
export const FEEDBACK_MIN = 5 // how long a tap reaction stays on screen
export const STAGES = [
  { name: 'Bé con', level: 1 },
  { name: 'Nhóc', level: 3 },
  { name: 'Lớn rồi', level: 6 },
]

const pad = (n) => (n < 10 ? `0${n}` : `${n}`)
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const dayKey = (ms) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
export function shiftDay(day, by) {
  const [y, m, d] = day.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + by, 12).getTime())
}
export const weekday = (day) => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d, 12).getDay()
}
const minuteOf = (ms) => new Date(ms).getHours() * 60 + new Date(ms).getMinutes()
export const isNight = (ms) => new Date(ms).getHours() >= 22 || new Date(ms).getHours() < 6

// ---- Saved state ----

export const initialState = (now) => ({ v: VERSION, born: dayKey(now), bank: 0, days: {}, seenLevel: 1, feedback: null })

const num = (v) => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : null)
const minutes = (list) => (Array.isArray(list) ? list.filter((m) => num(m) !== null && m < 1440) : [])

function cleanDay(r) {
  if (!r || typeof r !== 'object') return null
  return {
    steps: num(r.steps) || 0, goal: num(r.goal) || 8000, sleep: num(r.sleep), stand: num(r.stand),
    standGoal: num(r.standGoal) || 12, rest: num(r.rest), meals: minutes(r.meals), plays: minutes(r.plays),
  }
}

// Never throws: bad or old data gives a fresh pet, or keeps what is still readable.
export function parseState(text, now) {
  let raw
  try { raw = JSON.parse(text) } catch (e) { raw = null }
  if (!raw || typeof raw !== 'object' || !raw.days || typeof raw.days !== 'object') return initialState(now)
  const days = {}
  for (const key of Object.keys(raw.days)) {
    const r = /^\d{4}-\d\d-\d\d$/.test(key) && cleanDay(raw.days[key])
    if (r) days[key] = r
  }
  const fb = raw.feedback
  return {
    v: VERSION,
    born: typeof raw.born === 'string' && /^\d{4}-\d\d-\d\d$/.test(raw.born) ? raw.born : dayKey(now),
    bank: num(raw.bank) || 0,
    days,
    seenLevel: num(raw.seenLevel) || 1,
    feedback: fb && typeof fb.kind === 'string' && num(fb.at) ? { kind: fb.kind, at: fb.at } : null,
  }
}

// Old days leave the history but keep their XP.
export function prune(s, now) {
  const oldest = shiftDay(dayKey(now), 1 - HISTORY_DAYS)
  const gone = Object.keys(s.days).filter((k) => k < oldest)
  if (!gone.length) return s
  const days = { ...s.days }
  let { bank } = s
  for (const k of gone) {
    bank += dayXp(days[k])
    delete days[k]
  }
  return { ...s, days, bank }
}

const emptyDay = () => ({ steps: 0, goal: 8000, sleep: null, stand: null, standGoal: 12, rest: null, meals: [], plays: [] })
export const today = (s, now) => s.days[dayKey(now)] || emptyDay()

// Puts what the sensors say into today's record. Values never go down within a day.
export function withSensors(s, now, read) {
  const key = dayKey(now)
  const old = s.days[key] || emptyDay()
  const keep = (v, before) => (v === null || v === undefined ? before : v)
  const r = {
    ...old,
    steps: Math.max(old.steps, read.steps || 0),
    goal: read.goal || old.goal,
    sleep: keep(read.sleep, old.sleep),
    stand: read.stand === null || read.stand === undefined ? old.stand : Math.max(old.stand || 0, read.stand),
    standGoal: read.standGoal || old.standGoal,
    rest: keep(read.rest, old.rest),
  }
  if (JSON.stringify(r) === JSON.stringify(s.days[key])) return s
  return { ...s, days: { ...s.days, [key]: r } }
}

// ---- Taps ----

function care(s, now, list, gap, max, kinds) {
  const key = dayKey(now)
  const r = today(s, now)
  const at = minuteOf(now)
  const last = r[list][r[list].length - 1]
  const ok = r[list].length < max && (last === undefined || at - last >= gap || at < last)
  const days = ok ? { ...s.days, [key]: { ...r, [list]: [...r[list], at] } } : s.days
  return { ...s, days, feedback: { kind: ok ? kinds[0] : kinds[1], at: now } }
}
export const feed = (s, now) => care(s, now, 'meals', MEAL_GAP, MAX_MEALS, ['fed', 'full'])
export const play = (s, now) => care(s, now, 'plays', PLAY_GAP, MAX_PLAYS, ['played', 'tired'])

// ---- XP and levels ----

export const MEAL_XP = 5
export const PLAY_XP = 5
export function dayXp(r) {
  if (!r) return 0
  const part = (v, goal, points) => (v === null ? 0 : points * clamp(v / goal))
  return Math.round(part(r.steps, r.goal, 40) + part(r.sleep, 420, 20) + part(r.stand, r.standGoal, 20)
    + MEAL_XP * Math.min(3, r.meals.length) + PLAY_XP * Math.min(3, r.plays.length))
}
export const totalXp = (s) => Object.values(s.days).reduce((sum, r) => sum + dayXp(r), s.bank)
// Level n starts at 50 * n * (n - 1) XP: 0, 100, 300, 600, 1000...
export const levelStart = (n) => 50 * n * (n - 1)
export function levelOf(xp) {
  let n = 1
  while (xp >= levelStart(n + 1)) n++
  return n
}
export const stageOf = (level) => STAGES.reduce((found, st, i) => (level >= st.level ? i : found), 0)

export function progressOf(s, now) {
  const xp = totalXp(s)
  const level = levelOf(xp)
  const stage = stageOf(level)
  const next = STAGES[stage + 1]
  return {
    xp, level, stage, from: levelStart(level), to: levelStart(level + 1), today: dayXp(s.days[dayKey(now)]),
    nextStage: next ? next.level : null,
  }
}

// After a level up, the next open shows a reaction once.
export function noticeLevel(s, now) {
  const { level, stage } = progressOf(s, now)
  if (level <= s.seenLevel) return s
  const grew = stage > stageOf(s.seenLevel)
  return { ...s, seenLevel: level, feedback: { kind: grew ? 'grew' : 'level', at: now } }
}

// ---- Mood ----

export const thousands = (n) => `${Math.round(n)}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
export function duration(min) {
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  if (!h) return `${m} phút`
  return m ? `${h} giờ ${m} phút` : `${h} giờ`
}

export const MOOD_TEXT = {
  happy: 'Vui vẻ', normal: 'Thong thả', sleepy: 'Buồn ngủ', sad: 'Hơi buồn', excited: 'Phấn khích', sleeping: 'Đang ngủ',
}

const FEEDBACK = {
  fed: ['excited', `Măm măm, ngon quá! +${MEAL_XP} XP`],
  full: ['happy', `${NAME} còn no, để bữa sau nhé`],
  played: ['excited', `Vui quá! Nghỉ tay chút là đúng rồi. +${PLAY_XP} XP`],
  tired: ['happy', 'Vừa chơi xong, lát nữa chơi tiếp nhé'],
  level: ['excited', `${NAME} lên cấp rồi, cảm ơn bạn!`],
  grew: ['excited', `${NAME} vừa lớn thêm một chút!`],
}

// Average resting heart rate of earlier days, when there are enough of them.
export function restAverage(s, now) {
  const key = dayKey(now)
  const values = Object.keys(s.days).filter((k) => k < key && k >= shiftDay(key, -14))
    .map((k) => s.days[k].rest).filter((v) => v)
  return values.length >= 3 ? values.reduce((a, b) => a + b, 0) / values.length : null
}

// The parts of today that make the mood, each 0..1 or null when unknown.
export function factors(r, now) {
  const hour = new Date(now).getHours() + new Date(now).getMinutes() / 60
  const at = minuteOf(now)
  const expected = clamp((hour - 7) / 13, 0.1, 1) // share of the step goal expected by now
  const awake = Math.min(r.standGoal, Math.floor(hour) - 7)
  const lastMeal = r.meals[r.meals.length - 1]
  const sinceMeal = lastMeal === undefined ? at - 7 * 60 : at - lastMeal
  return {
    move: clamp(r.steps / (r.goal * expected)),
    stand: r.stand === null || awake < 2 ? null : clamp(r.stand / awake),
    food: lastMeal === undefined && hour < 10 ? null : sinceMeal <= 6 * 60 ? 1 : 0.5,
    sleep: r.sleep === null ? null : clamp(r.sleep / 420),
    played: r.plays.some((m) => at - m >= 0 && at - m <= 120),
  }
}

const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null)

// Returns { mood, reason } for the pet right now.
export function moodOf(s, now) {
  const r = today(s, now)
  const hour = new Date(now).getHours()
  if (isNight(now)) {
    return { mood: 'sleeping', reason: hour < 6 ? 'Còn sớm lắm, ngủ thêm chút nhé' : `${NAME} ngủ rồi. Bạn cũng nghỉ sớm nhé` }
  }
  const fb = s.feedback
  if (fb && FEEDBACK[fb.kind] && now - fb.at >= 0 && now - fb.at < FEEDBACK_MIN * 60000) {
    return { mood: FEEDBACK[fb.kind][0], reason: FEEDBACK[fb.kind][1] }
  }
  const f = factors(r, now)
  const steps = thousands(r.steps)
  if (r.steps >= r.goal) return { mood: 'excited', reason: `Đã đi ${steps} bước, đủ mục tiêu rồi!` }
  if (f.sleep !== null && r.sleep < 300 && hour < 14) {
    return { mood: 'sleepy', reason: `Đêm qua mới ngủ ${duration(r.sleep)}, hơi buồn ngủ` }
  }
  const avg = restAverage(s, now)
  if (r.rest && avg && r.rest >= avg + 8) return { mood: 'sleepy', reason: 'Nhịp tim nghỉ cao hơn mọi khi, nghỉ ngơi nhé' }
  if (hour >= 20) return { mood: 'sleepy', reason: 'Tối rồi, sắp đến giờ đi ngủ' }

  const parts = [['move', f.move], ['stand', f.stand], ['food', f.food]].filter(([, v]) => v !== null)
  const score = Math.min(1, mean(parts.map(([, v]) => v)) + (f.played ? 0.15 : 0))
  const weakest = parts.reduce((a, b) => (b[1] < a[1] ? b : a))
  const strongest = parts.reduce((a, b) => (b[1] > a[1] ? b : a))
  if (score >= 0.75) {
    if (f.played) return { mood: 'happy', reason: 'Vừa chơi cùng bạn, vui ghê' }
    const happy = {
      move: `Đã đi ${steps} bước, ${NAME} vui lắm`,
      stand: 'Bạn đứng dậy đều đặn, giỏi ghê',
      food: 'Được ăn no, thấy khoẻ hẳn',
    }
    return { mood: 'happy', reason: happy[strongest[0]] }
  }
  if (hour < 9 && r.steps < 300) return { mood: 'normal', reason: 'Chào buổi sáng! Hôm nay đi dạo chút nhé' }
  const low = {
    move: `${r.steps ? `Hôm nay mới đi ${steps} bước` : 'Hôm nay chưa đi dạo'}${score < 0.4 ? ', đi dạo cùng mình nhé?' : ''}`,
    stand: 'Ngồi hơi lâu rồi, đứng dậy vươn vai nhé',
    food: 'Đến giờ ăn chưa? Nhớ ăn đủ bữa nhé',
  }
  return { mood: score >= 0.4 ? 'normal' : 'sad', reason: low[weakest[0]] }
}

// How a whole day went, for the history. null when there is no record.
export function dayScore(r) {
  if (!r) return null
  const parts = [
    clamp(r.steps / r.goal),
    r.sleep === null ? null : clamp(r.sleep / 420),
    r.stand === null ? null : clamp(r.stand / r.standGoal),
    clamp((Math.min(3, r.meals.length) + Math.min(3, r.plays.length)) / 4),
  ].filter((v) => v !== null)
  return Math.round(100 * mean(parts))
}
export function dayMood(r) {
  const score = dayScore(r)
  if (score === null) return null
  if (r.steps >= r.goal && score >= 80) return 'excited'
  if (score >= 65) return 'happy'
  if (r.sleep !== null && r.sleep < 300) return 'sleepy'
  return score >= 40 ? 'normal' : 'sad'
}

export function lastDays(s, now, count) {
  const key = dayKey(now)
  return Array.from({ length: count }, (_, i) => {
    const day = shiftDay(key, i - count + 1)
    const r = s.days[day] || null
    return { day, record: r, score: dayScore(r), mood: dayMood(r) }
  })
}

export function daysTogether(s, now) {
  const [a, b] = [s.born, dayKey(now)].map((k) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d) })
  return Math.max(1, Math.round((b - a) / 86400000) + 1)
}
