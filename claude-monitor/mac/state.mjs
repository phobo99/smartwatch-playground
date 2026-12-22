// Session state on disk: one small JSON file per session.
//   file content: { id, project, state, ts, agent? }   ts = when this state began
//   file mtime:   last activity, used to expire sessions that died silently
import { rmSync, utimesSync } from 'node:fs'
import path from 'node:path'
import { baseDir, mtime, namesIn, prune, readJson, writeJson } from './store.mjs'
import { logState, recordCost, timelines, todayTotals } from './today.mjs'
import { readUsage, recordUsage } from './usage.mjs'

const HOUR = 3600_000
export const TTL = { running: 2 * HOUR, waiting: 12 * HOUR, done: 12 * HOUR }
const RANK = { waiting: 0, running: 1, done: 2 }

const sessionsDir = () => path.join(baseDir(), 'sessions')
const infoDir = () => path.join(baseDir(), 'info')
const validId = (id) => typeof id === 'string' && /^[\w-]{1,128}$/.test(id)
const projectName = (dir) => path.basename(String(dir || '')).slice(0, 60) || '?'

const NOTIFICATION = {
  permission_prompt: 'waiting',
  elicitation_dialog: 'waiting',
  elicitation_url_dialog: 'waiting',
  quota_auto_resume_stale: 'waiting',
  elicitation_response: 'running',
  elicitation_complete: 'running',
  quota_auto_resume_fired: 'running',
}

// Hook event -> 'running' | 'waiting' | 'done' | 'ended', or null to ignore.
export function stateFor(event) {
  switch (event.hook_event_name) {
    case 'UserPromptSubmit':
    case 'PostToolBatch':
      return 'running'
    case 'PreToolUse':
      return event.tool_name === 'AskUserQuestion' ? 'waiting' : null
    case 'Notification':
      return NOTIFICATION[event.notification_type] ?? null
    case 'Stop': {
      // Background subagents wake Claude up again, so the work is not finished.
      const tasks = Array.isArray(event.background_tasks) ? event.background_tasks : []
      return tasks.some((t) => t?.type === 'subagent' || t?.type === 'workflow') ? 'running' : 'done'
    }
    case 'StopFailure': // the turn died on an API error, the user has to act
      return 'waiting'
    case 'Interrupt':
      return 'done'
    case 'SessionEnd':
      return 'ended'
    default:
      return null
  }
}

function readSession(file) {
  const s = readJson(file)
  return s && s.state in TTL && Number.isFinite(s.ts) ? s : null
}

const expired = (session, seen, now) => now - seen > TTL[session.state]

export function record(event, projectDir, now = Date.now()) {
  const state = stateFor(event)
  const id = event.session_id
  if (!state || !validId(id)) return
  const file = path.join(sessionsDir(), `${id}.json`)
  let old = readSession(file)
  const seen = mtime(file) ?? now
  if (old && expired(old, seen, now)) {
    // It died, or the Mac slept: the time since then was not spent running.
    logState(seen, id, old.project, 'ended')
    old = null
  }
  if (state === 'ended') {
    if (old) logState(now, id, old.project, 'ended')
    rmSync(path.join(infoDir(), `${id}.json`), { force: true })
    return rmSync(file, { force: true })
  }

  const newTurn = event.hook_event_name === 'UserPromptSubmit'
  const agent = typeof event.agent_id === 'string' ? event.agent_id : undefined
  // One agent still waits for the user: another agent making progress does not change that.
  if (old?.state === 'waiting' && state === 'running' && !newTurn && old.agent !== agent) return
  if (old?.state === state && !newTurn) return utimesSync(file, now / 1000, now / 1000)

  if (newTurn) cleanUp(now)
  const project = projectName(projectDir || event.cwd)
  writeJson(file, { id, project, state, ts: now, agent })
  utimesSync(file, now / 1000, now / 1000)
  logState(now, id, project, state, newTurn)
}

function cleanUp(now) {
  for (const name of namesIn(sessionsDir())) {
    const file = path.join(sessionsDir(), name)
    const seen = mtime(file)
    const s = readSession(file)
    if (seen === null || now - seen <= TTL.done) continue
    if (s) logState(seen, s.id, s.project, 'ended')
    rmSync(file, { force: true })
  }
  prune(infoDir(), TTL.done, now)
  prune(baseDir(), HOUR, now, /\.tmp$/) // left by a status line that was killed while writing
}

export function listSessions(now = Date.now()) {
  const history = timelines(now)
  const live = []
  for (const name of namesIn(sessionsDir())) {
    if (!name.endsWith('.json')) continue
    const file = path.join(sessionsDir(), name)
    const s = readSession(file)
    const seen = mtime(file)
    if (!s || seen === null || expired(s, seen, now)) continue
    const info = readJson(path.join(infoDir(), name))
    live.push({ id: s.id, project: s.project, state: s.state, ts: s.ts, ...history.get(s.id), ...(info && { info }) })
  }
  return live.sort((a, b) => RANK[a.state] - RANK[b.state] || b.ts - a.ts)
}

// A live session runs until now, one that died silently until its last sign of life.
function seenUntil(id, now) {
  const file = path.join(sessionsDir(), `${id}.json`)
  const s = readSession(file)
  const seen = mtime(file)
  if (!s || seen === null) return 0
  return expired(s, seen, now) ? seen : now
}

// Everything the server sends.
export const snapshot = (now = Date.now()) => ({
  now,
  ...readUsage(now),
  today: todayTotals(now, (id) => seenUntil(id, now)),
  sessions: listSessions(now),
})

const num = (value, digits = 0) => (Number.isFinite(value) ? Number(value.toFixed(digits)) : undefined)

// Saves what the status line input says about plan usage and this session.
// Only numbers, the model name and the project folder name are kept.
export function recordStatus(input, now = Date.now()) {
  if (input.rate_limits) recordUsage(input.rate_limits, now)
  const id = input.session_id
  if (!validId(id)) return
  const cost = input.cost ?? {}
  writeJson(path.join(infoDir(), `${id}.json`), {
    model: String(input.model?.display_name ?? '').slice(0, 30) || undefined,
    context: num(input.context_window?.used_percentage),
    cost: num(cost.total_cost_usd, 2),
    duration: num(cost.total_duration_ms),
    added: num(cost.total_lines_added),
    removed: num(cost.total_lines_removed),
  })
  recordCost(id, projectName(input.workspace?.project_dir || input.cwd), {
    cost: cost.total_cost_usd, ms: cost.total_duration_ms, added: cost.total_lines_added, removed: cost.total_lines_removed,
  }, now)
}
