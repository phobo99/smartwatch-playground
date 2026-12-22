import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildDetailRequest, buildListRequest, loadDetail, loadPrs, parseFilter } from '../utils/github.js'
import { detail, empty, full, list, NOW, pr, reply, TOKEN } from './fixtures.mjs'

const load = (res) => loadPrs({ token: TOKEN, now: NOW, fetch: async () => res })
const loadOne = (res) => loadDetail({ token: TOKEN, repo: 'mai-demo/web-shop', number: 402, now: NOW, fetch: async () => res })
const code = async (res) => (await load(res)).error?.code
const variables = (options, terms = []) => JSON.parse(buildListRequest(TOKEN, terms, options).body).variables

test('one POST to api.github.com, token only in the header', () => {
  for (const req of [buildListRequest(TOKEN, []), buildDetailRequest(TOKEN, 'a/b', 1)]) {
    assert.equal(req.url, 'https://api.github.com/graphql')
    assert.equal(req.method, 'POST')
    assert.equal(req.headers.Authorization, `Bearer ${TOKEN}`)
    assert.ok(!req.body.includes(TOKEN))
  }
})

test('searches follow the options from the watch', () => {
  assert.deepEqual(variables(), {
    review: 'is:pr is:open archived:false review-requested:@me sort:updated-desc',
    mine: 'is:pr is:open archived:false author:@me sort:updated-desc',
    own: 'is:pr is:open archived:false user:@me -author:@me sort:updated-desc',
    oldest: 'is:pr is:open archived:false review-requested:@me sort:created-asc',
  })
  assert.deepEqual(variables({ lists: ['own'], sort: 'oldest', hideDrafts: true }),
    { own: 'is:pr is:open archived:false draft:false user:@me -author:@me sort:created-asc' })
  assert.match(variables({ sort: 'x) evil' }).mine, /sort:updated-desc$/)
})

test('filter becomes explicit OR terms', () => {
  const { terms, valid } = parseFilter(' acme-demo, https://github.com/mai-demo/notes/ ')
  assert.equal(valid, true)
  assert.match(variables({}, terms).mine, / \(user:acme-demo OR repo:mai-demo\/notes\)$/)
  assert.equal(parseFilter('').valid, true)
  assert.equal(parseFilter('a/b/c').valid, false)
  assert.equal(parseFilter('x) OR (is:pr').valid, false)
  assert.equal(parseFilter('a b c d e f g').valid, false)
})

test('lists: every CI state, drafts, authors, dates, totals, long titles, rate limit', async () => {
  const { ok, data, login, limit } = await load(reply(full))
  assert.equal(ok, true)
  assert.equal(data.review.total, 5)
  assert.equal(data.review.items[2].draft, true)
  assert.equal([...data.review.items[1].title].length, 80)
  assert.ok(data.review.items[1].title.endsWith('…'))
  assert.deepEqual(data.mine.items.map((p) => p.ci),
    ['passing', 'failing', 'pending', 'none', 'unknown', 'failing', 'pending'])
  assert.deepEqual(data.mine.items.slice(0, 3).map((p) => p.decision), ['approved', 'changes', 'none'])
  assert.equal(data.own.items[0].author, 'dependabot')
  assert.equal(data.mine.items[0].created, NOW / 1000 - 86400)
  assert.equal(login, 'mai-demo')
  assert.deepEqual(limit, { limit: 5000, remaining: 4987, resetAt: NOW + 40 * 60000 })
  assert.deepEqual(await load(reply(JSON.stringify(full))), await load(reply(full))) // body may be a string
})

test('empty lists, unreadable nodes, deleted authors, no rate limit data', async () => {
  assert.deepEqual((await load(reply(empty))).data.review, { total: 0, items: [] })
  const body = { data: { review: list([null, {}, { ...pr(1, 'a', 'x/y'), author: null }]) } }
  const { data, limit } = await load(reply(body))
  assert.deepEqual(data.review.items.map((p) => p.author), ['ghost'])
  assert.equal(limit, null)
})

test('detail: all fields, and refused fields are named', async () => {
  const { ok, detail: d } = await loadOne(reply(detail))
  assert.equal(ok, true)
  assert.deepEqual([d.state, d.mergeable, d.added, d.removed, d.files, d.comments, d.moreLabels],
    ['open', 'conflicting', 1240, 86, 17, 9, 5])
  assert.deepEqual(d.denied, [])

  const body = structuredClone(detail)
  Object.assign(body.data.repository.pullRequest, { totalCommentsCount: null, labels: null, statusCheckRollup: null, reviewDecision: null })
  body.errors = ['totalCommentsCount', 'labels', 'statusCheckRollup', 'reviewDecision']
    .map((name) => ({ type: 'FORBIDDEN', path: ['repository', 'pullRequest', name] }))
  const partial = (await loadOne(reply(body))).detail
  assert.deepEqual([partial.ci, partial.decision, partial.labels], ['unknown', 'unknown', []])
  assert.ok(partial.denied.includes('totalCommentsCount') && partial.denied.includes('labels'))
})

test('detail: missing PR, missing permission, bad input', async () => {
  const gone = { data: { repository: null }, errors: [{ type: 'NOT_FOUND', path: ['repository'], message: 'x' }] }
  assert.equal((await loadOne(reply(gone))).error.code, 'missing')
  const refused = { data: { repository: { pullRequest: null } }, errors: [{ type: 'FORBIDDEN', message: 'x' }] }
  assert.equal((await loadOne(reply(refused))).error.code, 'forbidden')
  const fetch = () => assert.fail('must not call GitHub')
  assert.equal((await loadDetail({ token: TOKEN, repo: 'a/b/c', number: 1, fetch })).error.code, 'missing')
  assert.equal((await loadDetail({ token: '', repo: 'a/b', number: 1, fetch })).error.code, 'no_token')
})

test('expired token, missing permission, server errors', async () => {
  assert.equal(await code(reply({ message: 'Bad credentials' }, 401)), 'auth')
  assert.equal(await code(reply({ message: 'Resource not accessible by personal access token' }, 403)), 'forbidden')
  assert.equal(await code(reply({ data: null, errors: [{ type: 'FORBIDDEN', message: 'no' }] })), 'forbidden')
  assert.equal(await code(reply('<html>502</html>', 502)), 'github')
  assert.equal(await code(reply({ errors: [{ message: 'Something went wrong' }] })), 'github')
})

test('primary and secondary rate limits', async () => {
  const error = async (res) => (await load(res)).error
  const reset = NOW / 1000 + 900
  assert.deepEqual(
    await error(reply({ errors: [{ type: 'RATE_LIMITED', message: 'x' }] }, 200,
      { 'X-RateLimit-Remaining': '0', 'X-RateLimit-Reset': String(reset) })),
    { code: 'rate', retryAt: reset * 1000 })
  assert.deepEqual(
    await error(reply({ message: 'You have exceeded a secondary rate limit' }, 403, { 'retry-after': ['30'] })),
    { code: 'rate', retryAt: NOW + 30000 })
  assert.deepEqual(await error(reply('', 429)), { code: 'rate', retryAt: NOW + 60000 })
})

test('no token or bad filter makes no call; network failures are mapped', async () => {
  const never = () => assert.fail('must not call GitHub')
  assert.equal((await loadPrs({ token: null, fetch: never })).error.code, 'no_token')
  assert.equal((await loadPrs({ token: TOKEN, filter: 'a/b/c', fetch: never })).error.code, 'filter')
  const offline = await loadPrs({ token: TOKEN, fetch: () => Promise.reject(new Error(TOKEN)) })
  assert.deepEqual(offline, { ok: false, error: { code: 'network' } })
  const hang = await loadPrs({ token: TOKEN, fetch: () => new Promise(() => {}), timeout: 5 })
  assert.equal(hang.error.code, 'network')
  assert.equal((await loadPrs({ token: TOKEN, fetch: async () => undefined })).error.code, 'github')
})
