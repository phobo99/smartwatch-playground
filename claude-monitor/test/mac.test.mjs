import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { TTL, listSessions, record, recordStatus, snapshot, stateFor } from '../mac/state.mjs'
import { lanAddress, loadToken, makeServer } from '../mac/server.mjs'

const mac = fileURLToPath(new URL('../mac/', import.meta.url))
const home = mkdtempSync(path.join(tmpdir(), 'claude-monitor-test-'))
const base = path.join(home, '.claude-monitor')
const dir = path.join(base, 'sessions')
process.env.CLAUDE_MONITOR_DIR = base
beforeEach(() => rmSync(base, { recursive: true, force: true }))
after(() => rmSync(home, { recursive: true, force: true }))

// A clean env with only HOME set also proves that the default location is used.
const env = { PATH: process.env.PATH, HOME: home }

function runHook(input, extra = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [`${mac}hook.mjs`], { env: { ...env, ...extra } })
    let output = ''
    child.stdout.on('data', (d) => { output += d })
    child.stderr.on('data', (d) => { output += d })
    child.on('close', (code) => resolve({ code, output }))
    child.stdin.on('error', () => {})
    child.stdin.end(typeof input === 'string' ? input : JSON.stringify(input))
  })
}
const event = (hook_event_name, more = {}) => ({ session_id: 's1', cwd: '/x/proj', hook_event_name, ...more })
const only = () => listSessions()[0]
const readUsage = (now) => snapshot(now).usage
const state = ({ id, project, state, ts }) => ({ id, project, state, ts })

test('maps every event to a state', () => {
  const cases = [
    [event('UserPromptSubmit'), 'running'],
    [event('PostToolBatch'), 'running'],
    [event('PreToolUse', { tool_name: 'AskUserQuestion' }), 'waiting'],
    [event('PreToolUse', { tool_name: 'Bash' }), null],
    [event('Notification', { notification_type: 'permission_prompt' }), 'waiting'],
    [event('Notification', { notification_type: 'elicitation_dialog' }), 'waiting'],
    [event('Notification', { notification_type: 'elicitation_response' }), 'running'],
    [event('Notification', { notification_type: 'idle_prompt' }), null],
    [event('Stop'), 'done'],
    [event('Stop', { background_tasks: [{ type: 'shell' }] }), 'done'],
    [event('Stop', { background_tasks: [{ type: 'subagent' }] }), 'running'],
    [event('StopFailure'), 'waiting'],
    [event('Interrupt'), 'done'],
    [event('SessionEnd'), 'ended'],
    [event('SomethingNew'), null],
  ]
  for (const [e, state] of cases) assert.equal(stateFor(e), state, JSON.stringify(e))
})

test('follows a session from prompt to end and keeps the start time of a state', () => {
  const now = Date.now()
  record(event('UserPromptSubmit'), undefined, now)
  record(event('PostToolBatch'), undefined, now + 10)
  assert.deepEqual(state(listSessions(now + 10)[0]), { id: 's1', project: 'proj', state: 'running', ts: now })
  record(event('Notification', { notification_type: 'permission_prompt' }), undefined, now + 20)
  assert.equal(only().state, 'waiting')
  record(event('PostToolBatch'), undefined, now + 30)
  assert.equal(only().state, 'running')
  record(event('Stop'), undefined, now + 40)
  assert.equal(only().state, 'done')
  record(event('SessionEnd'))
  assert.deepEqual(listSessions(), [])
})

test('progress in another agent does not hide a waiting prompt', () => {
  record(event('Notification', { notification_type: 'permission_prompt', agent_id: 'a1' }))
  record(event('PostToolBatch', { agent_id: 'a2' }))
  assert.equal(only().state, 'waiting')
  record(event('PostToolBatch', { agent_id: 'a1' }))
  assert.equal(only().state, 'running')
})

test('hook is silent and exits 0 on bad input', async () => {
  for (const input of ['', '{oops', 'null', '[]', '{}', event('Stop', { session_id: '../../evil' })]) {
    assert.deepEqual(await runHook(input), { code: 0, output: '' })
  }
  assert.deepEqual(listSessions(), [])
  assert.deepEqual(readdirSync(home), [])
})

test('hook exits 0 when the state dir cannot be written', async () => {
  const result = await runHook(event('Stop'), { CLAUDE_MONITOR_DIR: '/dev/null/nope' })
  assert.deepEqual(result, { code: 0, output: '' })
})

test('hook gives up when stdin never closes', async () => {
  const child = spawn(process.execPath, [`${mac}hook.mjs`], { env })
  assert.equal(await new Promise((resolve) => child.on('close', resolve)), 0)
})

test('stores no private fields, and only for the owner', async () => {
  await runHook(event('PreToolUse', {
    cwd: '/Users/me/secret-client/proj', transcript_path: '/Users/me/t.jsonl', tool_name: 'AskUserQuestion',
    tool_input: { questions: ['SECRET'] }, prompt: 'SECRET', message: 'SECRET', last_assistant_message: 'SECRET',
  }))
  const file = path.join(dir, 's1.json')
  const raw = readFileSync(file, 'utf8')
  assert.deepEqual(Object.keys(JSON.parse(raw)).sort(), ['id', 'project', 'state', 'ts'])
  assert.doesNotMatch(raw, /SECRET|secret-client|Users|transcript/)
  assert.equal(statSync(file).mode & 0o777, 0o600)
  assert.equal(statSync(dir).mode & 0o777, 0o700)
})

test('prefers the project root over the current directory', async () => {
  await runHook(event('UserPromptSubmit', { cwd: '/x/proj/src' }), { CLAUDE_PROJECT_DIR: '/x/proj' })
  assert.equal(only().project, 'proj')
})

test('parallel hooks leave whole files and no temp files', async () => {
  const jobs = []
  for (let i = 0; i < 12; i++) {
    jobs.push(runHook(event('UserPromptSubmit', { session_id: `p${i}` })))
    jobs.push(runHook(event(i % 2 ? 'UserPromptSubmit' : 'Stop', { session_id: 'shared' })))
  }
  await Promise.all(jobs)
  assert.equal(listSessions().length, 13)
  assert.ok(readdirSync(dir).every((name) => name.endsWith('.json')))
})

test('expires silent sessions and deletes their files on the next prompt', () => {
  const now = Date.now()
  record(event('UserPromptSubmit', { session_id: 'dead' }), undefined, now)
  record(event('Stop', { session_id: 'idle' }), undefined, now)
  const ids = (at) => listSessions(at).map((s) => s.id).sort()
  assert.deepEqual(ids(now + TTL.running - 1000), ['dead', 'idle'])
  assert.deepEqual(ids(now + TTL.running + 1000), ['idle'])
  assert.deepEqual(ids(now + TTL.done + 1000), [])
  const old = (now - TTL.done - 1000) / 1000
  for (const name of readdirSync(dir)) utimesSync(path.join(dir, name), old, old)
  record(event('UserPromptSubmit', { session_id: 'new' }), undefined, now)
  assert.deepEqual(readdirSync(dir), ['new.json'])
})

test('lists waiting, running, done, newest first', () => {
  const now = Date.now()
  const add = (id, name, at, more) => record(event(name, { session_id: id, ...more }), undefined, now + at)
  add('done', 'Stop', 5)
  add('run-old', 'UserPromptSubmit', 1)
  add('run-new', 'UserPromptSubmit', 3)
  add('wait', 'Notification', 0, { notification_type: 'permission_prompt' })
  assert.deepEqual(listSessions().map((s) => s.id), ['wait', 'run-new', 'run-old', 'done'])
})

test('token is random, private and reused', () => {
  const first = loadToken()
  assert.match(first.token, /^[0-9a-f]{32}$/)
  assert.equal(statSync(first.file).mode & 0o777, 0o600)
  assert.deepEqual(loadToken(), { ...first, created: false })
})

test('server needs the right token and only serves GET /sessions', async () => {
  record(event('UserPromptSubmit', { agent_id: 'a1' }))
  const server = makeServer('right')
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const get = (route, authorization, method = 'GET') =>
    fetch(`http://127.0.0.1:${server.address().port}${route}`, { method, headers: authorization ? { authorization } : {} })
  try {
    assert.equal((await get('/sessions')).status, 401)
    assert.equal((await get('/sessions', 'Bearer wrong')).status, 401)
    assert.equal((await get('/sessions', 'right')).status, 401)
    assert.equal((await get('/other', 'Bearer right')).status, 404)
    assert.equal((await get('/sessions', 'Bearer right', 'POST')).status, 405)
    const ok = await get('/sessions', 'Bearer right')
    assert.equal(ok.status, 200)
    const body = await ok.json()
    assert.deepEqual(Object.keys(body.sessions[0]).sort(), ['id', 'project', 'state', 'tl', 'ts', 'waited'])
    assert.deepEqual(Object.keys(body).sort(), ['chart', 'now', 'sessions', 'today', 'usage'])
  } finally {
    server.close()
  }
})

test('server binds to 127.0.0.1 by default and shows a new token once', async () => {
  const start = () => new Promise((resolve) => {
    const child = spawn(process.execPath, [`${mac}server.mjs`, '--port=0'], { env })
    let output = ''
    child.stdout.on('data', (d) => {
      output += d
      if (/Token:.*\n/.test(output)) child.kill()
    })
    child.on('close', () => resolve(output))
  })
  const first = await start()
  assert.match(first, /http:\/\/127\.0\.0\.1:\d+/)
  const token = readFileSync(path.join(base, 'token'), 'utf8').trim()
  assert.ok(first.includes(token))
  assert.ok(!(await start()).includes(token))
})

test('--lan picks a private IPv4 address, Wi-Fi first', () => {
  const v4 = (address, internal = false) => [{ family: 'IPv4', address, internal }]
  assert.equal(lanAddress({
    lo0: v4('127.0.0.1', true), bridge100: v4('192.168.64.1'), en0: v4('192.168.1.5'), utun3: v4('100.64.0.1'),
  }), '192.168.1.5')
  assert.equal(lanAddress({ lo0: v4('127.0.0.1', true), en0: v4('8.8.8.8') }), undefined)
})

test('status line saves usage and session numbers, nothing private, and prints one line', async () => {
  const resets_at = Math.floor(Date.now() / 1000) + 3600
  const input = {
    session_id: 's1', cwd: '/Users/me/SECRET/proj', transcript_path: '/Users/me/t.jsonl', session_name: 'SECRET',
    model: { id: 'x', display_name: 'Opus 5.5' }, context_window: { used_percentage: 8.4 },
    cost: { total_cost_usd: 0.5, total_duration_ms: 1000, total_lines_added: 3, total_lines_removed: 1 },
    rate_limits: { five_hour: { used_percentage: 42.3, resets_at } },
  }
  const run = (text) => new Promise((resolve) => {
    const child = spawn(process.execPath, [`${mac}statusline.mjs`], { env })
    let output = ''
    child.stdout.on('data', (d) => { output += d })
    child.stderr.on('data', (d) => { output += d })
    child.on('close', (code) => resolve({ code, output }))
    child.stdin.end(text)
  })
  assert.deepEqual(await run('{bad'), { code: 0, output: '' })
  assert.deepEqual(await run(JSON.stringify(input)), { code: 0, output: 'Opus 5.5 · 5h 42% · ctx 8%\n' })
  assert.deepEqual(readUsage().five_hour, { percent: 42.3, resetsAt: resets_at * 1000 })
  assert.equal(readUsage().seven_day, undefined)
  const logs = readdirSync(path.join(base, 'log')).map((name) => path.join(base, 'log', name))
  assert.equal(logs.length, 1)
  const files = [...logs, path.join(base, 'usage.json'), path.join(base, 'info', 's1.json'), path.join(base, 'cost', 's1.json')]
  for (const file of files) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), /SECRET|Users|jsonl/)
    assert.equal(statSync(file).mode & 0o777, 0o600)
  }
  record(event('UserPromptSubmit'))
  assert.equal(only().info.model, 'Opus 5.5')
  record(event('SessionEnd'))
  assert.deepEqual(readdirSync(path.join(base, 'info')), [])
})

test('old numbers from an idle session do not replace newer usage', () => {
  const now = Date.now()
  const report = (used_percentage, inMinutes) => recordStatus({
    rate_limits: { five_hour: { used_percentage, resets_at: now / 1000 + inMinutes * 60 } },
  }, now)
  report(50, 60)
  report(30, 60)
  assert.equal(readUsage(now).five_hour.percent, 50)
  recordStatus({ model: {} }, now) // no rate_limits, e.g. before the first response
  assert.equal(readUsage(now).five_hour.percent, 50)
  report(2, 300) // next window
  report(50, 60)
  assert.equal(readUsage(now).five_hour.percent, 2)
  assert.equal(readUsage(now + 301 * 60000).five_hour, undefined)
})
