import assert from 'node:assert/strict'
import { spawnSync, spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, beforeEach, test } from 'node:test'

const root = path.join(import.meta.dirname, '..')
const home = mkdtempSync(path.join(tmpdir(), 'mac-link-mac-'))
process.env.MAC_LINK_DIR = home
after(() => rmSync(home, { recursive: true, force: true }))
beforeEach(() => {
  rmSync(home, { recursive: true, force: true })
  mkdirSync(home)
})

const { jobName, readJobs, recordJob } = await import('../mac/jobs.mjs')
const { addItem, clearList, normalize, readList, readLists, removeItem, tickItem } = await import('../mac/lists.mjs')
const { addNote } = await import('../mac/notes.mjs')
const { ntfyMessage, push, topicUrl } = await import('../mac/ntfy.mjs')
const { makeCalendar, parseCalendar } = await import('../mac/calendar.mjs')
const { ACTIONS, makeControl, parseAudio } = await import('../mac/control.mjs')
const { loadToken, makeServer } = await import('../mac/server.mjs')
const { CONTROLS, durationText } = await import('../utils/shared.js')

const node = (args, env = {}) =>
  spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', env: { ...process.env, MAC_LINK_DIR: home, ...env } })
const nodeAsync = (args) => new Promise((resolve) => {
  const child = spawn(process.execPath, args, { cwd: root, env: { ...process.env, MAC_LINK_DIR: home } })
  let out = ''
  child.stdout.on('data', (d) => { out += d })
  child.on('exit', (status) => resolve({ status, out }))
})

test('durations read naturally', () => {
  assert.equal(durationText(4_400), '4 giây')
  assert.equal(durationText(95_000), '1 phút 35 giây')
  assert.equal(durationText(120_000), '2 phút')
  assert.equal(durationText(3_725_000), '1 giờ 2 phút')
  assert.equal(durationText(7_200_000), '2 giờ')
})

test('jobs: names hide arguments, damaged lines are skipped, newest first, file stays small', () => {
  assert.equal(jobName(['/usr/local/bin/npm', 'test', '--token=secret']), 'npm test')
  assert.equal(jobName([]), 'lệnh')
  recordJob({ name: 'a', start: 0, end: 1000, code: 0 })
  writeFileSync(path.join(home, 'jobs.jsonl'), '{bad\n{"name":1}\n', { flag: 'a' })
  recordJob({ name: 'b\u0007x', start: 500, end: 3000, code: 2 })
  assert.deepEqual(readJobs(), [{ name: 'b x', end: 3000, ms: 2500, code: 2 }, { name: 'a', end: 1000, ms: 1000, code: 0 }])
  assert.equal(statSync(path.join(home, 'jobs.jsonl')).mode & 0o777, 0o600)
  for (let i = 0; i < 1200; i++) recordJob({ name: 'x'.repeat(40), start: i, end: i + 10, code: 0 })
  assert.ok(statSync(path.join(home, 'jobs.jsonl')).size < 80_000)
  assert.equal(readJobs(3).length, 3)
})

test('notify runs the command without a shell, keeps its exit code, records it, and ntfy stays off', () => {
  const ok = node(['mac/notify.mjs', '--', process.execPath, '-e', 'console.log("hi")'])
  assert.equal(ok.status, 0)
  assert.equal(ok.stdout.trim(), 'hi')
  const bad = node(['mac/notify.mjs', '--name=build', '--', process.execPath, '-e', 'process.exit(3)'])
  assert.equal(bad.status, 3)
  const missing = node(['mac/notify.mjs', '--', 'no-such-command-xyz', 'arg'])
  assert.equal(missing.status, 127)
  const jobs = readJobs()
  assert.deepEqual(jobs.map((j) => [j.name, j.code]), [['no-such-command-xyz arg', 127], ['build', 3], ['node -e', 0]])
  assert.equal(node(['mac/notify.mjs']).status, 2)
  assert.equal(existsSync(path.join(home, 'ntfy')), false) // never created
})

test('ntfy: only with a topic file the user wrote, only one short line', async () => {
  assert.equal(topicUrl(), null)
  assert.equal(await push({ name: 'x', ms: 1, code: 0 }), false)
  writeFileSync(path.join(home, 'ntfy'), 'not a url\n')
  assert.equal(topicUrl(), null)
  assert.equal(ntfyMessage({ name: 'npm test', ms: 95_000, code: 0 }), 'Xong: npm test (1 phút 35 giây)')
  assert.equal(ntfyMessage({ name: 'cargo build', ms: 12_000, code: 101 }), 'Lỗi: cargo build (12 giây)')

  const got = []
  const fake = createServer((req, res) => {
    let body = ''
    req.on('data', (d) => { body += d })
    req.on('end', () => {
      got.push({ method: req.method, url: req.url, body, headers: req.headers })
      res.end('{}')
    })
  })
  await new Promise((resolve) => fake.listen(0, '127.0.0.1', resolve))
  try {
    writeFileSync(path.join(home, 'ntfy'), `http://127.0.0.1:${fake.address().port}/my-topic\n`)
    const run = await nodeAsync(['mac/notify.mjs', '--name=deploy', '--', process.execPath, '-e', 'process.exit(1)'])
    assert.equal(run.status, 1)
    assert.equal(got.length, 1)
    assert.equal(got[0].method, 'POST')
    assert.equal(got[0].url, '/my-topic')
    assert.match(got[0].body, /^Lỗi: deploy \(\d+ giây\)$/)
    assert.equal(got[0].headers.title, undefined)
    // A dead ntfy server does not change the result.
    writeFileSync(path.join(home, 'ntfy'), 'http://127.0.0.1:1/x')
    assert.equal(node(['mac/notify.mjs', '--', process.execPath, '-e', '0']).status, 0)
  } finally {
    fake.close()
  }
})

test('lists: hand-written formats, CLI edits, ticks by text, bad names refused', () => {
  assert.deepEqual(normalize(['Sữa', { text: 'Trứng', done: true }, null, { text: '' }]),
    [{ text: 'Sữa', done: false }, { text: 'Trứng', done: true }])
  assert.deepEqual(normalize({ items: ['a'] }), [{ text: 'a', done: false }])
  assert.deepEqual(normalize('junk'), [])
  mkdirSync(path.join(home, 'lists'))
  writeFileSync(path.join(home, 'lists', 'đi-chợ.json'), '["Sữa", "Trứng"]')
  writeFileSync(path.join(home, 'lists', 'broken.json'), '{nope')
  writeFileSync(path.join(home, 'lists', 'bad name.json'), '["x"]')

  assert.equal(node(['mac/list.mjs', 'add', 'đi-chợ', 'Rau', 'muống']).status, 0)
  assert.equal(node(['mac/list.mjs', 'add', '../etc', 'x']).status, 1)
  assert.deepEqual(readList('đi-chợ').map((i) => i.text), ['Sữa', 'Trứng', 'Rau muống'])
  assert.equal(tickItem('đi-chợ', 'Trứng', true), true)
  assert.equal(tickItem('đi-chợ', 'Trứng', true), true) // already ticked
  assert.equal(tickItem('đi-chợ', 'Không có', true), false)
  assert.equal(tickItem('../x', 'a', true), false)
  assert.equal(tickItem('đi-chợ', 'Sữa', 'yes'), false)
  assert.match(node(['mac/list.mjs', 'show', 'đi-chợ']).stdout, /2\. \[x\] Trứng/)
  assert.deepEqual(readLists().map((l) => [l.name, l.items.length]), [['broken', 0], ['đi-chợ', 3]])
  assert.equal(removeItem('đi-chợ', '1'), true)
  assert.equal(removeItem('đi-chợ', 'nothing'), false)
  assert.equal(clearList('đi-chợ', true), 1)
  assert.deepEqual(readList('đi-chợ').map((i) => i.text), ['Rau muống'])
  addItem('đi-chợ', 'x')
  assert.equal(clearList('đi-chợ'), 2)
  assert.throws(() => addItem('đi-chợ', '   '))
  assert.equal(statSync(path.join(home, 'lists', 'đi-chợ.json')).mode & 0o777, 0o600)
})

test('notes: only preset phrases, with the time, into notes.md', () => {
  const at = new Date(2026, 11, 22, 9, 5).getTime()
  assert.equal(addNote(0, at), '- 2026-12-22 09:05 Gọi lại')
  addNote(3, at)
  assert.equal(addNote(9), null)
  assert.equal(addNote('0'), null)
  assert.equal(addNote(1.5), null)
  assert.equal(readFileSync(path.join(home, 'notes.md'), 'utf8'),
    '# Ghi chú từ đồng hồ\n\n- 2026-12-22 09:05 Gọi lại\n- 2026-12-22 09:05 Ý tưởng\n')
})

test('calendar: keeps only title and times, answers at once, refreshes in the background', async () => {
  const now = 1_000_000
  const helper = JSON.stringify({
    status: 'ok',
    events: [
      { title: 'B', start: now + 5000, end: now + 9000, notes: 'secret', attendees: ['a@b.c'] },
      { title: 'gone', start: now - 9000, end: now - 1 },
      { title: 'A'.repeat(80), start: now - 1000, end: now + 1000 },
      { title: 'bad', start: 'x', end: now },
    ],
  })
  const parsed = parseCalendar(helper, now)
  assert.deepEqual(parsed.events.map(Object.keys), [['title', 'start', 'end'], ['title', 'start', 'end']])
  assert.equal(parsed.events[0].title.length, 40)
  assert.equal(parseCalendar('{"status":"denied","events":[{"title":"x","start":1,"end":2e12}]}', now).events.length, 0)
  assert.equal(parseCalendar('garbage', now).status, 'error')
  assert.equal(parseCalendar('{"status":"weird"}', now).status, 'error')

  let runs = 0
  let answer
  const cal = makeCalendar(() => { runs++; return new Promise((resolve) => { answer = resolve }) }, 60000)
  assert.deepEqual(cal.get(), { status: 'loading', events: [] })
  cal.get()
  assert.equal(runs, 1) // one helper at a time
  answer(JSON.stringify({ status: 'ok', events: [{ title: 'X', start: Date.now() + 1000, end: Date.now() + 60000 }] }))
  await cal.refresh()
  assert.equal(cal.get().events[0].title, 'X')
  assert.equal(runs, 1) // still fresh
  const failing = makeCalendar(() => Promise.reject(new Error('osascript failed')))
  await failing.refresh()
  assert.equal(failing.get().status, 'error')
})

test('controls: fixed argument lists, nothing else runs, permission errors are told apart', async () => {
  assert.deepEqual(Object.keys(ACTIONS).sort(), [...CONTROLS].sort())
  for (const list of Object.values(ACTIONS)) {
    for (const argv of list) assert.ok(['osascript', 'pmset'].includes(argv[0]) && argv.every((a) => typeof a === 'string'))
  }
  const ran = []
  let fail = null
  const control = makeControl(async (argv) => {
    ran.push(argv)
    if (argv.join(' ').includes('get volume settings') && argv.length === 5) return '44,false\n'
    if (fail) throw fail
    return ''
  })
  assert.deepEqual(await control.perform('rm -rf /'), { result: 'unknown' })
  assert.deepEqual(await control.perform('constructor'), { result: 'unknown' })
  assert.equal(ran.length, 0)
  assert.deepEqual(await control.perform('display_sleep'), { result: 'done', audio: { volume: 44, muted: false } })
  assert.deepEqual(ran[0], ['pmset', 'displaysleepnow'])
  ran.length = 0
  fail = Object.assign(new Error('Command failed'), { stderr: 'System Events got an error: osascript is not allowed to send keystrokes. (1002)' })
  assert.equal((await control.perform('lock')).result, 'permission')
  assert.equal(ran.length, 3) // login.framework, then the shortcut, then the volume
  fail = new Error('boom')
  assert.equal((await control.perform('mute')).result, 'failed')
  assert.deepEqual(parseAudio('missing value,true'), { volume: null, muted: true })
})

test('server: token file, auth, routes, bodies and the whitelist', async () => {
  rmSync(home, { recursive: true, force: true })
  const first = loadToken()
  assert.equal(first.created, true)
  assert.equal(statSync(first.file).mode & 0o777, 0o600)
  assert.equal(statSync(home).mode & 0o777, 0o700)
  assert.equal(loadToken().token, first.token)

  const performed = []
  const deps = {
    calendar: { get: () => ({ status: 'ok', events: [] }) },
    control: { audio: async () => ({ volume: 10, muted: false }), perform: async (a) => { performed.push(a); return { result: 'done' } } },
  }
  const server = makeServer(first.token, deps)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  const auth = { Authorization: `Bearer ${first.token}` }
  const call = async (p, options = {}) => {
    const res = await fetch(base + p, { ...options, headers: { ...auth, ...options.headers } })
    return { status: res.status, body: await res.json() }
  }
  try {
    assert.equal((await fetch(`${base}/state`)).status, 401)
    assert.equal((await fetch(`${base}/state`, { headers: { Authorization: 'Bearer x' } })).status, 401)
    const state = await call('/state')
    assert.equal(state.status, 200)
    assert.deepEqual(Object.keys(state.body).sort(), ['audio', 'calendar', 'jobs', 'lists', 'now'])
    assert.equal((await call('/nope')).status, 404)
    assert.equal((await call('/control')).status, 405)
    assert.equal((await call('/state', { method: 'POST', body: '{}' })).status, 405)
    assert.equal((await call('/control', { method: 'POST', body: 'not json' })).status, 400)
    assert.equal((await call('/control', { method: 'POST', body: '[1]' })).status, 400)
    assert.equal((await call('/control', { method: 'POST', body: '{"action":"lock"}' })).body.result, 'done')
    assert.deepEqual(performed, ['lock'])
    assert.equal((await call('/note', { method: 'POST', body: '{"preset":1}' })).body.result, 'done')
    assert.equal((await call('/note', { method: 'POST', body: '{"preset":"x"}' })).body.result, 'failed')
    assert.equal((await call('/tick', { method: 'POST', body: '{"list":"a","text":"b","done":true}' })).body.result, 'failed')
    const big = await fetch(`${base}/note`, { method: 'POST', headers: auth, body: 'x'.repeat(5000) }).catch(() => null)
    assert.ok(!big || big.status === 400)
  } finally {
    server.close()
  }
})
