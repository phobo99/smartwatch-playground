import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, beforeEach, test } from 'node:test'
import { askPhone, zepp } from './zepp-stubs.mjs'
import { actionRequest, baseUrl, fetchState, parseState, sendAction } from '../utils/client.js'
import { checkJobs, parseSeen, SEEN_KEY } from '../utils/alerts.js'
import { nextValue, parseSettings, SETTINGS_KEY } from '../utils/settings.js'
import {
  actionToast, buildList, buildScreens, buildSettings, buildWidget, CACHE_KEY, countdown, errorText, listTitle, parseCache,
} from '../utils/view.js'
import { samples } from '../tools/samples.mjs'

const home = mkdtempSync(path.join(tmpdir(), 'mac-link-app-'))
process.env.MAC_LINK_DIR = home
after(() => rmSync(home, { recursive: true, force: true }))
const { makeServer } = await import('../mac/server.mjs')

await import('../app.js')
await import('../app-side/index.js')
await import('../setting/index.js')
const pages = {}
for (const name of ['settings', 'list', 'index']) {
  await import(`../page/${name}.js`)
  pages[name] = zepp.Page
}
await import('../secondary-widget/index.js')

const nodeFetch = globalThis.fetch
// Zepp's fetch takes one object and resolves to { status, body }.
globalThis.fetch = async ({ url, ...options }) => {
  const res = await nodeFetch(url, options)
  return { status: res.status, body: await res.text() }
}
beforeEach(() => Object.assign(zepp, { widgets: [], toasts: [], vibrations: 0, settings: {}, disk: {}, respond: askPhone, pushed: null }))

const config = { url: 'http://mac:1', token: 't' }
const flush = () => new Promise((resolve) => setImmediate(resolve))
const shown = () => zepp.widgets.filter((w) => w.type === 'TEXT').map((w) => w.text)
const NOW = Date.now()
const state = (extra = {}) => ({
  now: NOW, audio: { volume: 30, muted: false }, lists: [], calendar: { status: 'ok', events: [] }, jobs: [], ...extra,
})

test('builds the base URL from what the user typed', () => {
  assert.equal(baseUrl(' 192.168.1.5:8788/ '), 'http://192.168.1.5:8788')
  assert.equal(baseUrl('https://mac.x.ts.net/state'), 'https://mac.x.ts.net')
  assert.equal(baseUrl(null), '')
})

test('maps every failure to its own error', async () => {
  const errorOf = async (conf, fetchFn, timeout) => (await fetchState(conf, fetchFn, timeout)).error
  const reply = (status, body) => async () => ({ status, body })
  assert.equal(await errorOf({ url: '', token: 't' }), 'no_config')
  assert.equal(await errorOf(config, reply(401, '{}')), 'unauthorized')
  assert.equal(await errorOf(config, async () => { throw new Error('refused') }), 'unreachable')
  assert.equal(await errorOf(config, () => { throw new Error('http blocked') }), 'unreachable')
  assert.equal(await errorOf(config, () => new Promise(() => {}), 5), 'unreachable')
  assert.equal(await errorOf(config, reply(502, '')), 'bad_response')
  assert.equal(await errorOf(config, reply(200, '<html>')), 'bad_response')
  assert.equal(await errorOf(config, reply(200, '{"a":1}')), 'bad_response')
  assert.equal(await errorOf(config, async () => undefined), 'bad_response')
  assert.equal(errorText({ error: 'unreachable', detail: 'timeout' }).title, 'Mac không trả lời')
  const titles = ['no_config', 'unauthorized', 'unreachable', 'bad_response', 'no_phone', 'bad_request']
  assert.equal(new Set(titles.map((error) => errorText({ error }).title)).size, titles.length)
})

test('state: moved onto the phone clock, trimmed, odd entries dropped', () => {
  const data = state({
    now: 1000,
    jobs: [{ name: 'n'.repeat(99), end: 900, ms: 5, code: 0 }, { name: 'x' }, null],
    calendar: { status: 'ok', events: [{ title: 'M', start: 2000, end: 3000, notes: 'secret' }, { title: 'bad' }] },
    lists: [{ name: 'a', items: [{ text: 'x', done: 1 }, null, 'y'] }, { name: 2 }],
  })
  const s = parseState(data, 5000)
  assert.deepEqual(s.jobs, [{ id: 900, name: 'n'.repeat(40), end: 4900, ms: 5, code: 0 }])
  assert.deepEqual(s.calendar.events, [{ title: 'M', start: 6000, end: 7000 }])
  assert.deepEqual(s.lists, [{ name: 'a', items: [{ text: 'x', done: false }] }])
  assert.equal(parseState({ ...data, calendar: { status: '???', events: 1 } }, 0).calendar.status, 'error')
})

test('the phone passes on only whitelisted actions and fields', async () => {
  assert.deepEqual(actionRequest({ method: 'CONTROL', action: 'lock', extra: 'rm -rf' }), { path: '/control', method: 'POST', body: { action: 'lock' } })
  assert.equal(actionRequest({ method: 'CONTROL', action: 'shell' }), null)
  assert.equal(actionRequest({ method: 'NOTE', preset: 7 }), null)
  assert.equal(actionRequest({ method: 'NOTE', preset: 'Gọi lại' }), null)
  assert.equal(actionRequest({ method: 'TICK', list: 'a', text: 'b', done: 'yes' }), null)
  assert.equal(actionRequest({ method: 'RUN' }), null)
  assert.equal((await sendAction(config, { method: 'CONTROL', action: 'x' }, () => assert.fail())).error, 'bad_request')
})

test('watch -> phone -> Mac server, end to end', async () => {
  const performed = []
  const deps = {
    calendar: { get: () => ({ status: 'ok', events: [{ title: 'Họp', start: NOW + 60000, end: NOW + 120000 }] }) },
    control: { audio: async () => ({ volume: 50, muted: true }), perform: async (a) => { performed.push(a); return { result: 'done', audio: { volume: 56, muted: false } } } },
  }
  const server = makeServer('a'.repeat(32), deps)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  zepp.settings = { url: `127.0.0.1:${server.address().port}`, token: 'a'.repeat(32) }
  try {
    const s = await askPhone({ method: 'STATE' })
    assert.equal(s.ok, true)
    assert.equal(s.calendar.events[0].title, 'Họp')
    assert.deepEqual(s.audio, { volume: 50, muted: true })
    const c = await askPhone({ method: 'CONTROL', action: 'volume_up' })
    assert.deepEqual([c.result, c.audio.volume, performed], ['done', 56, ['volume_up']])
    assert.equal((await askPhone({ method: 'NOTE', preset: 2 })).result, 'done')
    assert.equal((await askPhone({ method: 'TICK', list: 'none', text: 'x', done: true })).result, 'failed')
    zepp.settings.token = 'b'.repeat(32)
    assert.equal((await askPhone({ method: 'STATE' })).error, 'unauthorized')
  } finally {
    server.close()
  }
})

test('new finished jobs buzz once; the first look only remembers', () => {
  const jobs = [{ id: 5, code: 0, name: 'a', ms: 1000 }, { id: 3, code: 1, name: 'b', ms: 2000 }]
  assert.deepEqual(checkJobs(null, jobs, 'all'), { seen: 5, messages: [] })
  assert.deepEqual(checkJobs(3, jobs, 'all'), { seen: 5, messages: ['Xong: a (1 giây)'] })
  assert.deepEqual(checkJobs(2, jobs, 'fail').messages, ['Lỗi: b (2 giây)'])
  assert.deepEqual(checkJobs(2, jobs, 'off').messages, [])
  assert.equal(parseSeen(''), null)
  assert.equal(parseSeen('junk'), null)
  assert.equal(parseSeen('12'), 12)
})

test('index page: polls, caches, vibrates for new jobs, confirms lock, sends notes', async () => {
  const replies = []
  zepp.respond = async (req) => {
    replies.push(req)
    if (req.method === 'STATE') return { ok: true, ms: 3, ...parseState(state({ jobs: zepp.jobs }), Date.now()) }
    return { ok: true, result: 'done', audio: { volume: 36, muted: false } }
  }
  zepp.jobs = [{ name: 'old', end: NOW - 9000, ms: 1000, code: 0 }]
  const page = pages.index
  page.build()
  await flush()
  assert.equal(zepp.vibrations, 0)
  assert.ok(parseCache(zepp.disk[CACHE_KEY]))
  assert.equal(zepp.disk[SEEN_KEY], `${NOW - 9000}`)
  assert.equal(zepp.swiper.count, 6)

  zepp.jobs = [{ name: 'npm test', end: NOW, ms: 61000, code: 0 }, ...zepp.jobs]
  page.poll()
  await flush()
  assert.equal(zepp.vibrations, 1)
  assert.deepEqual(zepp.toasts, ['Xong: npm test (1 phút 1 giây)'])
  page.poll()
  await flush()
  assert.equal(zepp.vibrations, 1)

  page.act({ control: 'lock' })
  assert.ok(shown().includes('Khoá Mac?'))
  assert.ok(!replies.some((r) => r.method === 'CONTROL'))
  page.act({ cancel: true })
  assert.ok(!shown().includes('Khoá Mac?'))
  page.act({ control: 'lock' })
  page.act({ confirm: true })
  await flush()
  assert.deepEqual(replies.filter((r) => r.method === 'CONTROL'), [{ method: 'CONTROL', action: 'lock' }])
  assert.equal(zepp.toasts.at(-1), 'Đã khoá Mac')
  page.act({ control: 'volume_up' })
  await flush()
  assert.equal(zepp.toasts.at(-1), 'Âm lượng 36%')
  assert.equal(parseCache(zepp.disk[CACHE_KEY]).audio.volume, 36)
  page.act({ note: 1 })
  await flush()
  assert.equal(zepp.toasts.at(-1), 'Đã ghi: Xem lại PR')
  page.act({ open: 'đi-chợ' })
  assert.deepEqual(zepp.pushed, { url: 'page/list', params: 'đi-chợ' })
  page.onDestroy()
})

test('index page without a phone shows the problem and keeps the old numbers', async () => {
  zepp.respond = () => new Promise(() => {})
  zepp.disk[CACHE_KEY] = JSON.stringify({ at: NOW, jobs: [], lists: [], calendar: { status: 'ok', events: [] }, audio: null })
  zepp.respond = async () => ({ ok: false, error: 'no_config', detail: '' })
  pages.index.build()
  await flush()
  assert.ok(shown().some((t) => t.startsWith('Chưa cấu hình · số cũ')))
  pages.index.onDestroy()
})

test('list page ticks at once and puts it back when the Mac says no', async () => {
  const list = { name: 'đi-chợ', items: [{ text: 'Sữa', done: false }] }
  zepp.disk[CACHE_KEY] = JSON.stringify({ at: NOW, jobs: [], lists: [list], calendar: { status: 'ok', events: [] }, audio: null })
  let answer
  zepp.respond = (req) => {
    assert.deepEqual(req, { method: 'TICK', list: 'đi-chợ', text: 'Sữa', done: true })
    return new Promise((resolve) => { answer = resolve })
  }
  const page = pages.list
  page.onInit('đi-chợ')
  page.build()
  assert.ok(shown().includes('Đi chợ'))
  page.tick(0)
  assert.equal(parseCache(zepp.disk[CACHE_KEY]).lists[0].items[0].done, true)
  answer({ ok: true, result: 'failed' })
  await flush()
  assert.equal(parseCache(zepp.disk[CACHE_KEY]).lists[0].items[0].done, false)
  assert.equal(zepp.toasts.at(-1), 'Mac không làm được lệnh này')
})

test('settings page cycles values and survives bad saved data', () => {
  assert.deepEqual(parseSettings('{bad'), { poll: 15, vibrate: 'all' })
  assert.deepEqual(parseSettings('{"poll":7,"vibrate":"fail"}'), { poll: 15, vibrate: 'fail' })
  assert.equal(nextValue({ poll: 60, vibrate: 'off' }, 'vibrate').vibrate, 'all')
  pages.settings.build()
  zepp.widgets.find((w) => w.type === 'BUTTON').click_func()
  assert.equal(JSON.parse(zepp.disk[SETTINGS_KEY]).poll, 30)
})

test('widget shows the saved data and counts down on the watch clock', () => {
  zepp.disk[CACHE_KEY] = JSON.stringify({
    at: Date.now(), jobs: [], lists: [], audio: null,
    calendar: { status: 'ok', events: [{ title: 'Standup', start: Date.now() + 25 * 60000 - 1000, end: Date.now() + 40 * 60000 }] },
  })
  zepp.SecondaryWidget.build()
  assert.ok(shown().includes('Standup'))
  assert.deepEqual(shown().filter((t) => /^\d$/.test(t)), ['2', '5'])
  zepp.SecondaryWidget.onDestroy()
  const e = { start: 0, end: 30 * 60000 }
  assert.deepEqual(countdown(e, 60000), { live: true, value: '29', unit: 'phút còn lại' })
  assert.deepEqual(countdown({ start: 125 * 60000, end: 0 }, 0), { live: false, value: '2:05', unit: 'giờ nữa' })
  assert.equal(parseCache('{"jobs":[]}'), null)
  assert.equal(listTitle('đi-chợ'), 'Đi chợ')
  assert.equal(actionToast({ method: 'CONTROL', action: 'lock' }, { ok: true, result: 'permission' }).split('\n')[0], 'Mac chưa cho phép.')
})

test('everything stays inside the rounded screen, taps are big, and every image exists', () => {
  const assets = path.join(import.meta.dirname, '..', 'assets/390x450-amazfit-bip-6')
  const now = Date.now()
  const long = 'x'.repeat(80)
  const cache = {
    at: now, audio: { volume: null, muted: true },
    jobs: Array.from({ length: 10 }, (_, i) => ({ id: i, name: long, end: now - i * 9e7, ms: 9e8, code: i % 3 })),
    calendar: { status: 'ok', events: Array.from({ length: 6 }, (_, i) => ({ title: long, start: now + i * 9e6, end: now + i * 9e6 + 9e5 })) },
    lists: Array.from({ length: 4 }, (_, i) => ({ name: long.slice(0, 24) + i, items: Array.from({ length: 40 }, () => ({ text: long, done: true })) })),
  }
  const settings = parseSettings('')
  // Free-scrolling pages move their rows through the corners, so only fixed screens are checked for that.
  const scrolling = new Set(['list', 'list notes', 'list empty', 'list gone', 'settings'])
  const shots = samples()
  const fixed = [
    ...Object.keys(shots).filter((name) => !scrolling.has(name)).map((name) => shots[name]),
    buildScreens({ cache, settings, errors: 999, error: { error: 'unreachable', detail: long } }, now),
    buildScreens({ cache, settings, confirm: 'lock' }, now),
    buildWidget(cache, now),
  ]
  const all = [...fixed, ...[...scrolling].map((name) => shots[name]), buildList(cache.lists[0]), buildSettings(settings)]
  const R = 86
  for (const op of all.flat()) {
    for (const src of op.type === 'image' ? [op.src] : op.type === 'tap' ? [`${op.src}.png`, `${op.src}_press.png`] : []) {
      assert.ok(existsSync(path.join(assets, src)), src)
    }
    if (op.action) assert.ok(op.h >= 60, `tap ${JSON.stringify(op.action)} is ${op.h} high`)
    if (op.type === 'button' || op.type === 'tap') assert.ok(op.x + op.w <= 390 && op.x >= 0)
  }
  for (const op of fixed.flat()) {
    if (!op.w || op.src === 'tap_full') continue
    const y = op.y % 450
    const edge = Math.min(y, 450 - y - op.h)
    assert.ok(edge >= 0, `${op.type} ${op.text} crosses a screen edge`)
    const inset = edge >= R ? 0 : R - Math.sqrt(R * R - (R - edge) ** 2)
    assert.ok(op.x >= inset && 390 - op.x - op.w >= inset, `${op.type} ${op.text} at y=${y}`)
  }
})
