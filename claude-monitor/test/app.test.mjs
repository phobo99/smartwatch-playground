import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { askPhone, zepp } from './zepp-stubs.mjs'
import { fetchSessions, sessionsUrl } from '../utils/client.js'
import {
  ageText, COLOR, buildDetail, buildScreens, buildSettings, buildWidget, durationText, errorText, paceText, parseCache, screenNames,
  stateRanges, toRows,
} from '../utils/view.js'
import { checkAlerts } from '../utils/alerts.js'
import { nextValue, OPTIONS, parseSettings } from '../utils/settings.js'
import { loadToken, makeServer } from '../mac/server.mjs'

await import('../app.js')
await import('../app-side/index.js')
await import('../setting/index.js')
const pages = {}
for (const name of ['sessions', 'session', 'settings']) {
  await import(`../page/${name}.js`)
  pages[name] = zepp.Page
}
await import('../page/index.js')
await import('../secondary-widget/index.js')

const home = mkdtempSync(path.join(tmpdir(), 'claude-monitor-test-'))
process.env.CLAUDE_MONITOR_DIR = home
const nodeFetch = globalThis.fetch
// Zepp's fetch takes one object and resolves to { status, body }.
globalThis.fetch = async ({ url, ...options }) => {
  const res = await nodeFetch(url, options)
  return { status: res.status, body: await res.text() }
}
after(() => rmSync(home, { recursive: true, force: true }))
beforeEach(() => Object.assign(zepp, { widgets: [], toasts: [], vibrations: 0, settings: {}, disk: {}, respond: askPhone }))

const config = { url: 'http://mac:1', token: 't' }
const session = (id, state, ts = 0, age = 0) => ({ id, project: id, state, ts, age })
const flush = () => new Promise((resolve) => setImmediate(resolve))
const shown = () => zepp.widgets.filter((w) => w.type === 'TEXT' && w.visible).map((w) => w.text)
const list = () => zepp.widgets.find((w) => w.type === 'SCROLL_LIST')

test('builds the URL from what the user typed', () => {
  assert.equal(sessionsUrl(' 192.168.1.5:8787/ '), 'http://192.168.1.5:8787/sessions')
  assert.equal(sessionsUrl('https://mac.x.ts.net'), 'https://mac.x.ts.net/sessions')
  assert.equal(sessionsUrl('http://mac:1/sessions'), 'http://mac:1/sessions')
  assert.equal(sessionsUrl(null), '')
})

test('maps every failure to its own error', async () => {
  const errorOf = async (conf, fetchFn, timeout) => (await fetchSessions(conf, fetchFn, timeout)).error
  const reply = (status, body) => async () => ({ status, body })
  assert.equal(await errorOf({ url: '', token: 't' }), 'no_config')
  assert.equal(await errorOf({ url: 'x', token: null }), 'no_config')
  assert.equal(await errorOf(config, reply(401, '{}')), 'unauthorized')
  assert.equal(await errorOf(config, async () => { throw new Error('refused') }), 'unreachable')
  assert.equal(await errorOf(config, () => { throw new Error('http blocked') }), 'unreachable')
  assert.equal(await errorOf(config, () => new Promise(() => {}), 5), 'unreachable')
  assert.equal(await errorOf(config, reply(502, '')), 'bad_response')
  assert.equal(await errorOf(config, reply(200, '<html>')), 'bad_response')
  assert.equal(await errorOf(config, reply(200, '{"a":1}')), 'bad_response')
  assert.equal(await errorOf(config, reply(200, 'null')), 'bad_response')
  assert.equal(await errorOf(config, async () => undefined), 'bad_response')
  assert.equal(errorText({ error: 'unreachable', detail: 'timeout' }).title, 'Mac không trả lời')
  assert.equal(errorText({ error: 'bad_response', detail: 'HTTP 502' }).title, 'Server đã tắt')
  const titles = ['no_config', 'unauthorized', 'unreachable', 'bad_response', 'no_phone']
    .map((error) => errorText({ error }).title)
  assert.equal(new Set(titles).size, 5)
})

test('accepts text or parsed bodies, sorts, and uses the Mac clock for age', async () => {
  const body = {
    now: 100_000,
    sessions: [
      session('d', 'done', 90_000), session('r', 'running', 40_000), session('w', 'waiting', 10_000),
      session('x', 'unknown'), null,
    ],
  }
  for (const value of [body, JSON.stringify(body)]) {
    const result = await fetchSessions(config, async () => ({ status: 200, body: value }))
    assert.deepEqual(result.sessions.map((s) => [s.id, s.age]), [['w', 90], ['r', 60], ['d', 10]])
  }
})

test('formats rows and state ranges', () => {
  assert.deepEqual([5, 60, 3599, 7200].map(ageText), ['dưới 1 phút', '1 phút', '59 phút', '2 giờ'])
  const sessions = [session('a', 'waiting'), session('b', 'done'), session('c', 'done')]
  assert.deepEqual(stateRanges(sessions, { waiting: 1, running: 2, done: 3 }), [
    { start: 0, end: 0, type_id: 1 }, { start: 1, end: 2, type_id: 3 },
  ])
  assert.equal(toRows([session('a-very-long-project-name-here', 'done')])[0].project.length, 19)
})

test('decides when to buzz', () => {
  const settings = parseSettings('{"onDone":true,"five_hour":80}')
  const now = 1_000_000
  let memory = { usage: {} }
  const check = (sessions, percent = 0, resetsAt = now + 1e6, custom = settings) => {
    const result = checkAlerts(memory, { usage: { five_hour: { percent, resetsAt } }, sessions }, custom, now)
    memory = result.memory
    return result.messages
  }
  assert.deepEqual(check([session('a', 'waiting', 1)]), []) // page just opened
  assert.deepEqual(check([session('a', 'waiting', 1), session('b', 'waiting', 1)]), ['b đang chờ bạn'])
  assert.deepEqual(check([session('a', 'waiting', 2)]), ['a đang chờ bạn']) // waits again
  assert.deepEqual(check([session('a', 'done', 3)]), ['a đã xong'])
  assert.deepEqual(check([session('a', 'done', 3)]), [])
  assert.deepEqual(check([session('a', 'done', 4)], 0, 0, parseSettings('{"onWaiting":false}')), [])

  assert.deepEqual(check([], 79.9), [])
  assert.deepEqual(check([], 81), ['Usage 5 giờ: 81%'])
  assert.deepEqual(check([], 95, now + 1e6 + 30_000), []) // once per window, reset time wobbles
  assert.deepEqual(check([], 95, now + 1e6, { ...settings, five_hour: 90 }), ['Usage 5 giờ: 95%']) // stricter limit chosen
  assert.deepEqual(check([], 85, now + 9e6), ['Usage 5 giờ: 85%']) // next window
  assert.deepEqual(check([], 99, now - 1), []) // already reset
  assert.deepEqual(check([], 99, now + 99e6, { ...settings, five_hour: 0 }), []) // off
})

const usage = (now) => ({
  at: now,
  five_hour: { percent: 42.4, resetsAt: now + 72 * 60000 },
  seven_day: { percent: 91, resetsAt: now + 50 * 3600000 },
})
const tapRow = (n) => zepp.widgets.filter((w) => w.normal_src === 'tap.png')[n].click_func()

test('page polls, vibrates once per wait, shows errors, and stops when closed', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() })
  let requests = 0
  let result = { ok: true, ms: 12, usage: null, sessions: [] }
  zepp.respond = async () => { requests++; return result }
  const page = Object.create(zepp.Page)
  const next = async () => { t.mock.timers.tick(15000); await flush() }

  page.build()
  assert.deepEqual(zepp.swiper, { height: 450, count: 7 })
  assert.ok(shown().includes('Đang tải…'))
  await flush()
  for (const text of ['Chưa có phiên nào', 'Chưa có usage', 'Hỏi lại mỗi 15 giây. Chỉ cập nhật và rung khi app đang mở.']) assert.ok(shown().includes(text), text)

  result = { ok: true, ms: 12, usage: usage(Date.now()), sessions: [session('a', 'waiting', 1)] }
  await next()
  await next()
  assert.equal(zepp.vibrations, 1) // the wait and the 7-day limit, reported together
  assert.deepEqual(zepp.toasts, ['a đang chờ bạn\nUsage 7 ngày: 91%'])
  for (const text of ['42%', '91%', 'a', 'chờ bạn · dưới 1 phút']) assert.ok(shown().includes(text), text)
  tapRow(0)
  assert.deepEqual(zepp.pushed, { url: 'page/session', params: 'a' })

  result = { ok: false, error: 'unauthorized', detail: 'HTTP 401', ms: 9 }
  await next()
  assert.ok(shown().some((text) => text.startsWith('Sai token · số cũ')))
  assert.ok(shown().includes('42%')) // old numbers stay visible

  zepp.respond = () => { requests++; return new Promise(() => {}) } // phone never answers
  await next()
  t.mock.timers.tick(20000)
  await flush()
  assert.ok(shown().some((text) => text.startsWith('Mất kết nối điện thoại')))
  assert.ok(shown().includes('2')) // errors in a row

  zepp.respond = async () => { requests++; return result }
  result = { ok: true, ms: 1, usage: null, sessions: [session('a', 'waiting', 1)] }
  await next()
  assert.equal(zepp.vibrations, 1) // same wait as before the errors

  page.onDestroy()
  const before = requests
  t.mock.timers.tick(60000)
  await flush()
  assert.equal(requests, before)
})

test('first open without config explains what to do', async () => {
  zepp.respond = async () => ({ ok: false, error: 'no_config', detail: '', ms: 0 })
  const page = Object.create(zepp.Page)
  page.build()
  await flush()
  page.onDestroy()
  assert.ok(shown().includes('Chưa cấu hình'))
})

test('list and detail pages read what the main page saved', () => {
  const info = { model: 'Opus 5.5', context: 73.6, cost: 1.234, duration: 3_900_000, added: 120, removed: 8 }
  const sessions = [{ ...session('w', 'waiting'), info }, ...'abcd'.split('').map((id) => session(id, 'done'))]
  zepp.disk.lastResult = JSON.stringify({ at: Date.now(), usage: null, sessions })
  pages.sessions.build()
  assert.equal(list().data_count, 5)
  list().item_click_func(null, 0)
  assert.deepEqual(zepp.pushed, { url: 'page/session', params: 'w' })

  zepp.widgets = []
  pages.session.onInit('w')
  pages.session.build()
  for (const text of ['74%', 'Opus 5.5', '1 giờ 5 phút', '+120 / -8', '~$1.23']) assert.ok(shown().includes(text), text)
  zepp.widgets = []
  pages.session.onInit('gone')
  pages.session.build()
  assert.deepEqual(shown(), ['Phiên đã đóng'])
})

const HOUR = 3_600_000
const project = (name) => ({ name, sessions: 1, turns: 9999, minutes: 1439, cost: 12345.67, added: 123456, removed: 123456 })
const fullCache = (now, sessions) => ({
  at: now, usage: usage(now), sessions,
  chart: {
    five_hour: { v: [-1, 0, 5, 20, 42], pace: now + HOUR },
    seven_day: { v: Array.from({ length: 28 }, (_, i) => i * 3), pace: 0 },
  },
  today: { ...project(''), projectCount: 9, projects: 'abcde'.split('').map((c) => project(c.repeat(60))) },
})
const defaults = parseSettings('')
const screens = (state, now) => buildScreens({ settings: defaults, errors: 0, ...state }, now)

test('everything stays inside the rounded screen and buttons are easy to hit', () => {
  const now = Date.now()
  const tl = Array.from({ length: 8 }, (_, i) => ['rwde'[i % 4], now - (9 - i) * HOUR])
  const many = 'abcdef'.split('').map((id) => ({ ...session(id.repeat(30), 'waiting'), tl, waited: 9 * HOUR }))
  const cache = fullCache(now, many)
  const old = { at: now, usage: usage(now), sessions: many }
  const error = { error: 'unreachable', detail: 'x'.repeat(60) }
  const all = [
    screens({ cache, ms: 1, total: 2 }, now), screens({ cache, error, errors: 120 }, now),
    screens({ cache: old }, now), screens({ cache: { ...cache, usage: null } }, now),
    screens({ cache: null, error }, now), screens({ cache: null, busy: true }, now),
    buildDetail(many[0], now, now), buildDetail(null, now, now), buildWidget(cache, now), buildWidget(null, now),
  ]
  const R = 86
  for (const op of all.flat().filter((o) => o.w && o.src !== 'tap_full')) {
    const y = op.y % 450
    const edge = Math.min(y, 450 - y - op.h) // distance to the nearest horizontal edge
    assert.ok(edge >= 0, `${op.type} ${op.text} crosses a screen edge`)
    const inset = edge >= R ? 0 : R - Math.sqrt(R * R - (R - edge) ** 2)
    assert.ok(op.x >= inset && 390 - op.x - op.w >= inset, `${op.type} ${op.text} at y=${y}`)
    if (op.action) assert.ok(op.h >= 60)
  }
  for (const op of buildSettings(defaults)) if (op.action) assert.ok(op.h >= 60 && op.x + op.w <= 365)
})

test('charts draw one bar per bucket, the estimate, and stay the same size on refresh', () => {
  const now = new Date(2026, 5, 10, 15, 0).getTime()
  const cache = fullCache(now, [])
  const only5h = { ...defaults, sessions: false, today: false, projects: false }
  const chart = (c) => screens({ cache: c, settings: only5h }, now).filter((op) => op.y >= 450 && op.y < 900)
  const ops = chart(cache)
  assert.ok(ops.some((o) => /^Ước tính: .* chạm 100% lúc 16:00\.$/.test(o.text)))
  assert.ok(ops.some((o) => o.type === 'rect' && o.h === 4 && o.color === COLOR.waiting)) // estimate dots
  const later = { ...cache, chart: { ...cache.chart, five_hour: { v: [0, 1, 2, 3, 4, 5, 6] } } }
  assert.equal(chart(later).length, ops.length)
  assert.ok(chart(later).some((o) => o.text === 'Chưa đủ dữ liệu để ước tính.'))
  const window = { percent: 100, resetsAt: now + HOUR }
  assert.equal(paceText(window, undefined, now), 'Đã chạm 100%. Có lại lúc 16:00.')
  assert.equal(paceText({ ...window, percent: 10 }, 0, now), 'Ước tính: theo tốc độ này đủ tới lúc reset.')
})

test('settings: defaults, bad saved values, and which screens show', () => {
  assert.deepEqual(parseSettings('{bad'), defaults)
  assert.deepEqual(parseSettings('{"poll":1,"five_hour":"x","extra":2}'), defaults)
  assert.equal(parseSettings('{"poll":60}').poll, 60)
  assert.equal(screenNames(defaults).length, 7)
  let none = defaults
  for (const { key } of OPTIONS.slice(5)) none = nextValue(none, key)
  assert.deepEqual(screenNames(none), ['usage', 'connection'])

  pages.settings.build()
  zepp.widgets.filter((w) => w.normal_src === 'tap.png')[6].click_func() // charts
  assert.equal(JSON.parse(zepp.disk.settings).charts, false)
  assert.equal(shown().filter((text) => text === 'tắt').length, 2)
})

test('settings changed while the page stays open apply to the next poll', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() })
  let requests = 0
  zepp.respond = async () => { requests++; return { ok: true, ms: 1, usage: null, sessions: [] } }
  const page = Object.create(zepp.Page)
  page.build()
  await flush()
  zepp.disk.settings = JSON.stringify({ poll: 60, projects: false })
  t.mock.timers.tick(15000)
  await flush()
  assert.deepEqual([requests, zepp.swiper.count], [2, 6])
  t.mock.timers.tick(59000)
  await flush()
  assert.equal(requests, 2)
  t.mock.timers.tick(1000)
  await flush()
  assert.equal(requests, 3)
  page.onDestroy()
})

test('data saved by version 1.2 still opens, totals of another day are labelled', () => {
  const now = new Date(2026, 5, 10, 0, 30).getTime()
  const old = parseCache(JSON.stringify({ at: now, usage: usage(now), sessions: [session('a', 'waiting')] }))
  const texts = (ops) => ops.map((o) => o.text)
  assert.ok(texts(screens({ cache: old }, now)).includes('Cần server bản 2.0 trên Mac.'))
  assert.ok(texts(buildDetail(old.sessions[0], now, now)).includes('Chưa có mốc nào'))
  assert.ok(texts(buildWidget(old, now)).includes('a chờ <1 phút'))
  assert.ok(texts(screens({ cache: fullCache(now - HOUR, []) }, now)).includes('Ngày 9/6'))
  assert.equal(parseCache('{"sessions":5}'), null)
})

test('detail shows the timeline newest first and the waiting time', () => {
  const now = new Date(2026, 5, 10, 15, 0).getTime()
  const at = now - 60_000
  const s = { ...session('a', 'waiting', at - 120_000, 120), waited: 300_000, tl: [['r', at - 600_000], ['w', at - 120_000]] }
  const texts = buildDetail(s, now, at).map((o) => o.text)
  assert.ok(texts.includes('6 phút')) // 5 saved + 1 since then
  const from = texts.indexOf('14:57')
  assert.deepEqual(texts.slice(from, from + 6), ['14:57', 'chờ bạn', '3 phút', '14:49', 'đang chạy', '8 phút'])
})

test('usage that has reset is not shown as current', () => {
  const now = Date.now()
  const texts = buildWidget({ at: now, usage: usage(now), sessions: [] }, now + 73 * 60000).map((o) => o.text)
  const fresh = buildWidget({ at: now, usage: usage(now), sessions: [] }, now).map((o) => o.text)
  assert.ok(fresh.some((text) => /^(CN|T[2-7]) \d\d:\d\d · 2 ngày \d+ giờ nữa$/.test(text)))
  assert.ok(texts.includes('--') && !texts.includes('42%') && texts.includes('7 ngày 91%'))
  assert.deepEqual([59, 60, 1500].map((m) => durationText(m * 60000)), ['59 phút', '1 giờ 0 phút', '1 ngày 1 giờ'])
})

test('settings page saves trimmed values', () => {
  const store = { url: 'http://old' }
  const settingsStorage = { getItem: (k) => store[k], setItem: (k, v) => { store[k] = v } }
  const inputs = []
  const walk = (node) => {
    if (node.kind === 'TextInput') inputs.push(node.props)
    if (Array.isArray(node.children)) node.children.forEach(walk)
  }
  walk(zepp.AppSettingsPage.build({ settingsStorage }))
  assert.deepEqual(inputs.map((i) => i.value), ['http://old', ''])
  inputs[0].onChange(' http://mac:1 ')
  inputs[1].onChange('abc\n')
  assert.deepEqual(store, { url: 'http://mac:1', token: 'abc' })
})

test('end to end: hook -> server -> phone -> watch', async () => {
  const hook = (event) => spawnSync(process.execPath, [fileURLToPath(new URL('../mac/hook.mjs', import.meta.url))], {
    input: JSON.stringify(event), env: { PATH: process.env.PATH, HOME: home, CLAUDE_MONITOR_DIR: home },
  })
  hook({ hook_event_name: 'UserPromptSubmit', session_id: 'e2e', cwd: '/x/my-app', prompt: 'secret' })
  spawnSync(process.execPath, [fileURLToPath(new URL('../mac/statusline.mjs', import.meta.url))], {
    input: JSON.stringify({ session_id: 'e2e', rate_limits: { five_hour: { used_percentage: 37, resets_at: Date.now() / 1000 + 3600 } } }),
    env: { PATH: process.env.PATH, HOME: home, CLAUDE_MONITOR_DIR: home },
  })
  const { token } = loadToken()
  const server = makeServer(token)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${server.address().port}`
  // The phone replies with a JSON string.
  const ask = () => askPhone({ method: 'SESSIONS' }).then((r) => JSON.parse(r))
  try {
    assert.equal((await ask()).error, 'no_config')
    zepp.settings = { url, token: 'wrong' }
    assert.equal((await ask()).error, 'unauthorized')
    zepp.settings = { url, token }
    const running = await ask()
    assert.deepEqual([running.ok, running.sessions[0].project, running.sessions[0].state], [true, 'my-app', 'running'])

    const page = Object.create(zepp.Page)
    page.build()
    while (page.busy) await flush()
    hook({ hook_event_name: 'Notification', notification_type: 'permission_prompt', session_id: 'e2e', cwd: '/x/my-app' })
    page.poll()
    while (page.busy) await flush()
    page.onDestroy()
    assert.equal(zepp.vibrations, 1)
    assert.ok(shown().includes('my-app') && shown().includes('chờ bạn · dưới 1 phút'))
    assert.ok(shown().includes('37%')) // from the status line
    assert.ok(shown().includes('Chưa đủ dữ liệu để ước tính.'))
    assert.equal(JSON.parse(zepp.disk.lastResult).today.turns, 1)
  } finally {
    server.closeAllConnections()
    server.close()
  }
  assert.equal((await ask()).error, 'unreachable')

  const html = createServer((req, res) => res.end('<html>'))
  await new Promise((resolve) => html.listen(0, '127.0.0.1', resolve))
  zepp.settings = { url: `http://127.0.0.1:${html.address().port}`, token }
  assert.equal((await ask()).error, 'bad_response')
  html.closeAllConnections()
  html.close()
})

test('swipe widget shows the last result the page saved', async () => {
  zepp.SecondaryWidget.build()
  assert.ok(shown().includes('Chạm để tải lần đầu'))
  const now = Date.now()
  zepp.disk.lastResult = JSON.stringify({ at: now, usage: usage(now), sessions: [session('api', 'waiting', 1)] })
  zepp.SecondaryWidget.onResume()
  assert.ok(shown().includes('42%') && shown().includes('1 chờ') && shown().includes('0 chạy'))
  assert.ok(shown().includes('api chờ <1 phút'))
  zepp.widgets.find((w) => w.type === 'BUTTON').click_func()
  assert.equal(zepp.pushed.url, 'page/index')
})
