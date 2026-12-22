// Session history and today's totals.
//   log/state-<day>.jsonl   { t, id, p: project, s: state, n?: 1 for a new turn }
//   cost/<id>.json          status line totals of one session, see recordCost()
import path from 'node:path'
import {
  appendLog, baseDir, dayKey, dayStart, mtime, namesIn, prune, readJson, readLog, writeJson,
} from './store.mjs'

const MINUTE = 60_000
const KEEP_DAYS = 2 // today and the two days before
const COST_TTL = 14 * 24 * 60 * MINUTE
const SLACK = 5000 // a status line run is killed after 1 s, so a late one is never older
const MAX_TIMELINE = 8
const MAX_PROJECTS = 5
const FIELDS = ['cost', 'ms', 'added', 'removed']
const costDir = () => path.join(baseDir(), 'cost')

export const logState = (t, id, project, state, newTurn) =>
  appendLog('state', KEEP_DAYS, { t, id, p: project, s: state, ...(newTurn && { n: 1 }) })

// The status line reports totals since the session began, also after a resume, and /clear
// starts again from 0. So one day is: carry + (last - base).
//   base:  the totals when the day began, or when counting started again
//   carry: what was counted today before the last restart
// Writing it twice changes nothing, so parallel runs cannot count something double.
export function recordCost(id, project, totals, now) {
  if (!FIELDS.some((key) => Number.isFinite(totals[key]))) return
  const file = path.join(costDir(), `${id}.json`)
  const zero = Object.fromEntries(FIELDS.map((key) => [key, 0]))
  const old = readJson(file)
  const next = Object.fromEntries(
    FIELDS.map((key) => [key, Number.isFinite(totals[key]) ? totals[key] : old?.last[key] ?? 0]))
  const day = dayKey(now)

  if (!old) {
    prune(costDir(), COST_TTL, now)
    // First time we see it. A resumed session brings totals from other days: skip those.
    const isNew = next.ms <= 5 * MINUTE && dayKey(now - next.ms) === day
    return writeJson(file, { day, project, at: now, last: next, base: isNew ? zero : next, carry: zero })
  }
  if (old.at > now) return
  const { last } = old
  if (next.ms < last.ms && last.ms - next.ms <= SLACK) return // a late, older run
  let { base, carry } = old.day === day ? old : { base: last, carry: zero }
  // From 0, or back to an older saved point? From 0 it cannot exceed the time since then.
  const fromZero = next.ms <= now - old.at + SLACK
  for (const key of FIELDS) {
    if (next[key] >= last[key]) continue
    carry = { ...carry, [key]: carry[key] + last[key] - base[key] }
    base = { ...base, [key]: fromZero ? 0 : next[key] }
  }
  writeJson(file, { day, project, at: now, last: next, base, carry })
}

function byId(entries) {
  const groups = new Map()
  for (const entry of entries) {
    if (!groups.has(entry.id)) groups.set(entry.id, [])
    groups.get(entry.id).push(entry)
  }
  return groups
}

// Log entries of one session -> [{ state, from, to }]. `until` ends the one still open.
function spans(entries, until) {
  const list = []
  for (const { t, s } of entries) {
    const last = list.at(-1)
    if (last?.state === s) continue
    if (last) last.to = t
    list.push({ state: s, from: t, to: t })
  }
  const last = list.at(-1)
  if (last && last.state !== 'ended') last.to = Math.max(last.from, until)
  return list
}

// id -> { tl: [[first letter of the state, start time], ...], waited: ms } for live sessions.
export function timelines(now) {
  const result = new Map()
  for (const [id, entries] of byId(readLog('state', KEEP_DAYS, now))) {
    const list = spans(entries, now)
    result.set(id, {
      tl: list.slice(-MAX_TIMELINE).map(({ state, from }) => [state[0], from]),
      waited: list.reduce((sum, s) => sum + (s.state === 'waiting' ? s.to - s.from : 0), 0),
    })
  }
  return result
}

// Minutes covered by the intervals; sessions running side by side count once.
function minutes(intervals) {
  let total = 0
  let end = 0
  for (const [from, to] of intervals.sort((a, b) => a[0] - b[0])) {
    total += Math.max(0, to - Math.max(from, end))
    end = Math.max(end, to)
  }
  return Math.round(total / MINUTE)
}

// seenUntil(id): until when a session that never ended counts, see state.mjs.
export function todayTotals(now, seenUntil) {
  const start = dayStart(now)
  const today = dayKey(now)
  const sessions = new Map()
  const session = (id, project) => {
    if (!sessions.has(id)) sessions.set(id, { project, turns: 0, running: [], cost: 0, added: 0, removed: 0 })
    return sessions.get(id)
  }

  // Yesterday's log tells what was already running at midnight.
  for (const [id, entries] of byId(readLog('state', 1, now))) {
    const running = spans(entries, seenUntil(id))
      .filter((s) => s.state === 'running' && s.to > start)
      .map((s) => [Math.max(s.from, start), s.to])
    if (!running.length && !entries.some((e) => e.t >= start && e.s !== 'ended')) continue
    const s = session(id, entries.at(-1).p)
    s.running = running
    s.turns = entries.filter((e) => e.n && e.t >= start).length
  }
  for (const name of namesIn(costDir())) {
    const file = path.join(costDir(), name)
    if (!name.endsWith('.json') || mtime(file) < start) continue
    const record = readJson(file)
    if (record?.day !== today) continue
    const { carry, last, base } = record
    const [cost, , added, removed] = FIELDS.map((key) => carry[key] + last[key] - base[key])
    if (cost || added || removed) Object.assign(session(name.slice(0, -5), record.project), { cost, added, removed })
  }

  const sum = (list) => {
    const add = (key) => list.reduce((total, s) => total + s[key], 0)
    return {
      sessions: list.length,
      turns: add('turns'),
      minutes: minutes(list.flatMap((s) => s.running)),
      cost: Math.round(add('cost') * 100) / 100,
      added: add('added'),
      removed: add('removed'),
    }
  }
  const all = [...sessions.values()]
  const projects = Object.entries(Object.groupBy(all, (s) => s.project))
    .map(([name, list]) => ({ name, ...sum(list) }))
    .sort((a, b) => b.cost - a.cost || b.minutes - a.minutes || b.turns - a.turns)
  return { ...sum(all), projectCount: projects.length, projects: projects.slice(0, MAX_PROJECTS) }
}
