import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { appendFileSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { listSessions, record, recordStatus, snapshot } from '../mac/state.mjs'
import { appendLog, dayKey } from '../mac/store.mjs'

const base = mkdtempSync(path.join(tmpdir(), 'claude-monitor-test-'))
process.env.CLAUDE_MONITOR_DIR = base
beforeEach(() => readdirSync(base).forEach((name) => rmSync(path.join(base, name), { recursive: true })))
after(() => rmSync(base, { recursive: true, force: true }))

const MIN = 60_000
const HOUR = 60 * MIN
const at = (day, hour, minute = 0) => new Date(2026, 5, day, hour, minute).getTime()
const hook = (now, name, id = 's1', project = 'proj', more = {}) =>
  record({ session_id: id, cwd: `/x/${project}`, hook_event_name: name, ...more }, undefined, now)
const wait = (now, id) => hook(now, 'Notification', id, 'proj', { notification_type: 'permission_prompt' })
const status = (now, cost, ms, { id = 's1', project = 'proj', added = 0, removed = 0, limits } = {}) => recordStatus({
  session_id: id, workspace: { project_dir: `/x/${project}` }, rate_limits: limits,
  cost: { total_cost_usd: cost, total_duration_ms: ms, total_lines_added: added, total_lines_removed: removed },
}, now)
const usage = (now, five, fiveReset, seven, sevenReset) => recordStatus({
  rate_limits: {
    five_hour: { used_percentage: five, resets_at: fiveReset / 1000 },
    ...(seven !== undefined && { seven_day: { used_percentage: seven, resets_at: sevenReset / 1000 } }),
  },
}, now)
const logFile = (kind, now) => path.join(base, 'log', `${kind}-${dayKey(now)}.jsonl`)
const lines = (kind, now) => readFileSync(logFile(kind, now), 'utf8').trim().split('\n')

test('usage series: carried forward, never down inside a window, other windows ignored', () => {
  const reset = at(10, 15)
  usage(at(10, 9), 80, at(10, 10)) // the window before
  usage(at(10, 10, 25), 10, reset)
  usage(at(10, 10, 45), 20, reset)
  usage(at(10, 10, 46), 12, reset) // idle session with old numbers
  const { v, pace } = snapshot(at(10, 11, 5)).chart.five_hour
  assert.deepEqual(v, [-1, -1, 10, 10, 20, 20, 20])
  assert.equal(pace, undefined) // two samples are not enough
  assert.deepEqual(snapshot(at(10, 15, 1)).chart, {})
})

test('samples are bounded: at most one per 5 minutes unless a whole percent changed', () => {
  const now = at(10, 10)
  for (let s = 0; s < 600; s += 5) usage(now + s * 1000, 10 + s / 1000, now + HOUR)
  assert.equal(lines('usage', now).length, 2)
  usage(now + 601_000, 11.2, now + HOUR)
  assert.equal(lines('usage', now).length, 3)
})

test('pace: needs data, then says when it is full or that it lasts', () => {
  const reset = at(10, 15)
  const run = (percents, step, now) => {
    percents.forEach((p, i) => usage(at(10, 10) + i * step, p, reset))
    return snapshot(now).chart.five_hour.pace
  }
  assert.equal(run([0, 5, 9], 4 * MIN, at(10, 10, 10)), undefined) // only 10 minutes
  // 40% per hour: full 1.5 h after 11:00.
  assert.equal(run([0, 10, 20, 30, 40], 15 * MIN, at(10, 11)), at(10, 12, 30))
  assert.equal(snapshot(at(10, 12, 30)).chart.five_hour.pace, 0) // nothing happened for an hour
  usage(at(10, 12, 31), 100, reset)
  assert.equal(snapshot(at(10, 12, 32)).chart.five_hour.pace, undefined) // full already
})

test('7-day series spans several log files, old files are deleted', () => {
  const reset = at(17, 12)
  for (let day = 10; day <= 16; day++) usage(at(day, 13), (day - 9) * 10, at(day, 17), (day - 9) * 10, reset)
  const { v, pace } = snapshot(at(16, 14)).chart.seven_day
  assert.equal(v.length, 25)
  assert.deepEqual([v[0], v[4], v[24]], [10, 20, 70])
  assert.equal(pace, 0) // 10% a day, 22 hours left
  const old = Date.now() - 30 * 24 * HOUR
  appendLog('usage', 8, { t: old })
  appendLog('state', 2, { t: old })
  usage(Date.now(), 1, Date.now() + HOUR)
  const names = readdirSync(path.join(base, 'log'))
  assert.ok(!names.includes(path.basename(logFile('usage', old))))
  assert.ok(names.includes(path.basename(logFile('state', old)))) // the other kind cleans its own
})

test('damaged log lines are skipped', () => {
  const now = at(10, 10)
  usage(now, 10, now + HOUR)
  appendFileSync(logFile('usage', now), '{"t":\nnull\n[]\n')
  assert.deepEqual(snapshot(now + MIN).usage.five_hour.percent, 10)
})

test('parallel status lines: no broken lines, no double counting, highest value wins', async () => {
  const now = Date.now()
  const resets_at = Math.floor(now / 1000) + 3600
  const run = (percent, id) => new Promise((resolve) => {
    const child = spawn(process.execPath, [fileURLToPath(new URL('../mac/statusline.mjs', import.meta.url))], {
      env: { PATH: process.env.PATH, HOME: base, CLAUDE_MONITOR_DIR: base },
    })
    child.stdout.resume()
    child.on('close', resolve)
    child.stdin.end(JSON.stringify({
      session_id: id, cwd: '/x/proj', cost: { total_cost_usd: 1, total_duration_ms: 1000, total_lines_added: 5 },
      rate_limits: { five_hour: { used_percentage: percent, resets_at } },
    }))
  })
  const codes = await Promise.all(Array.from({ length: 24 }, (_, i) => run(i, `p${i % 4}`)))
  assert.ok(codes.every((code) => code === 0))
  for (const line of lines('usage', now)) JSON.parse(line)
  const { usage: live, today } = snapshot()
  assert.equal(live.five_hour.percent, 23)
  // A session under a minute old is new unless midnight just passed.
  if (new Date(now).getHours() + new Date(now).getMinutes() > 0) assert.deepEqual([today.cost, today.added, today.sessions], [4, 20, 4])
  assert.equal(statSync(logFile('usage', now)).mode & 0o777, 0o600)
  assert.equal(statSync(path.join(base, 'log')).mode & 0o777, 0o700)
})

test('cost: status line totals are cumulative, repeated runs count once', () => {
  const now = at(10, 10)
  status(now, 0, 1000)
  status(now + MIN, 1, MIN, { added: 10 })
  status(now + MIN, 1, MIN, { added: 10 })
  status(now + 2 * MIN, 2.5, 2 * MIN, { added: 30, removed: 4 })
  status(now + 2 * MIN + 500, 2.4, 2 * MIN - 800, { added: 28 }) // an older run that finished late
  const { today } = snapshot(now + 3 * MIN)
  assert.deepEqual([today.cost, today.added, today.removed, today.sessions], [2.5, 30, 4, 1])
})

test('cost: /clear, same or new session id, starts from 0 and keeps what was counted', () => {
  const now = at(10, 10)
  status(now, 0, 1000)
  status(now + 60 * MIN, 5, 60 * MIN)
  status(now + 62 * MIN, 0.5, 2 * MIN) // same id
  status(now + 70 * MIN, 1.5, 10 * MIN)
  assert.equal(snapshot(now + 71 * MIN).today.cost, 6.5)
  status(now + 72 * MIN, 0, 500, { id: 's2' }) // new id
  status(now + 80 * MIN, 2, 8 * MIN, { id: 's2' })
  assert.equal(snapshot(now + 81 * MIN).today.cost, 8.5)
})

test('cost: spending of other days and of a resume from an older point is not counted', () => {
  status(at(10, 10), 7, 5 * HOUR, { id: 'resumed' }) // never seen, clearly older than today's work
  status(at(10, 11), 8, 6 * HOUR, { id: 'resumed' })
  assert.equal(snapshot(at(10, 11)).today.cost, 1)
  status(at(10, 11, 1), 6, 4 * HOUR, { id: 'resumed' }) // restored from an older save
  status(at(10, 11, 30), 6.25, 4.5 * HOUR, { id: 'resumed' })
  assert.equal(snapshot(at(10, 11, 31)).today.cost, 1.25)
})

test('midnight: cost, turns and running time go to the right day', () => {
  hook(at(10, 23, 40), 'UserPromptSubmit')
  status(at(10, 23, 41), 0, MIN)
  status(at(10, 23, 59), 3, 19 * MIN, { added: 100 })
  assert.deepEqual([snapshot(at(10, 23, 59)).today.cost, snapshot(at(10, 23, 59)).today.minutes], [3, 19])
  let { today } = snapshot(at(11, 0, 10))
  assert.deepEqual([today.cost, today.turns, today.minutes, today.sessions], [0, 0, 10, 1]) // still running
  hook(at(11, 0, 20), 'Stop')
  status(at(11, 0, 20), 4, 40 * MIN, { added: 120 })
  hook(at(11, 1), 'UserPromptSubmit')
  hook(at(11, 1, 5), 'Stop');
  ({ today } = snapshot(at(11, 2)))
  assert.deepEqual([today.cost, today.added, today.turns, today.minutes], [1, 20, 1, 25])
  assert.equal(snapshot(at(12, 9)).today.sessions, 0)
})

test('per project split; sessions side by side count once in the total', () => {
  hook(at(10, 9), 'UserPromptSubmit', 'a', 'web')
  hook(at(10, 9, 10), 'UserPromptSubmit', 'b', 'api')
  hook(at(10, 9, 20), 'UserPromptSubmit', 'a', 'web') // queued while running
  hook(at(10, 9, 30), 'Stop', 'a', 'web')
  hook(at(10, 9, 40), 'Stop', 'b', 'api')
  status(at(10, 9, 5), 0, MIN, { id: 'b', project: 'api' })
  status(at(10, 9, 40), 2, 30 * MIN, { id: 'b', project: 'api', added: 7 })
  hook(at(10, 9, 50), 'SessionEnd', 'b', 'api') // totals survive the end of the session
  const { today } = snapshot(at(10, 10))
  assert.deepEqual([today.sessions, today.turns, today.minutes, today.cost], [2, 3, 40, 2])
  assert.deepEqual(today.projects.map((p) => [p.name, p.turns, p.minutes, p.cost, p.added]), [['api', 1, 30, 2, 7], ['web', 2, 30, 0, 0]])
  for (let i = 0; i < 9; i++) hook(at(10, 11), 'UserPromptSubmit', `x${i}`, `p${i}`)
  const many = snapshot(at(10, 11, 1)).today
  assert.deepEqual([many.projects.length, many.projectCount], [5, 11])
})

test('a session that died is not counted as running until now', () => {
  hook(at(10, 9), 'UserPromptSubmit')
  hook(at(10, 9, 30), 'PostToolBatch')
  assert.equal(snapshot(at(10, 14)).today.minutes, 30)
  hook(at(10, 14), 'UserPromptSubmit') // resumed
  hook(at(10, 14, 10), 'Stop')
  assert.equal(snapshot(at(10, 15)).today.minutes, 40)
  assert.deepEqual(listSessions(at(10, 15))[0].tl, [
    ['r', at(10, 9)], ['e', at(10, 9, 30)], ['r', at(10, 14)], ['d', at(10, 14, 10)],
  ])
})

test('timeline is bounded and counts how long the session waited', () => {
  const start = at(10, 9)
  for (let i = 0; i < 10; i++) {
    hook(start + i * 10 * MIN, 'UserPromptSubmit')
    wait(start + (i * 10 + 2) * MIN)
    hook(start + (i * 10 + 5) * MIN, 'PostToolBatch')
  }
  wait(start + 100 * MIN)
  const [s] = listSessions(start + 104 * MIN)
  assert.equal(s.tl.length, 8)
  assert.deepEqual(s.tl.at(-1), ['w', start + 100 * MIN])
  assert.equal(s.waited, 34 * MIN)
})

test('a huge log stops growing', () => {
  const now = Date.now()
  appendLog('state', 2, { t: now })
  writeFileSync(logFile('state', now), 'x'.repeat(2_000_001))
  appendLog('state', 2, { t: now })
  assert.equal(statSync(logFile('state', now)).size, 2_000_001)
})
