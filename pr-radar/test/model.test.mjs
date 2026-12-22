import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  applySettings, changeSetting, findNews, isStale, oldestReview, queryOf, readCache, readDetail, readSettings, saveDetail, saveSettings,
} from '../utils/model.js'
import { memory, NOW } from './fixtures.mjs'

const sec = NOW / 1000
const item = (number, extra) => ({ repo: 'a/b', number, title: 't', created: sec - 100 * number, updated: sec - 1000 / number, ci: 'passing', ...extra })
const list = (items, total = items.length) => ({ total, items })
const numbers = (l) => l.items.map((p) => p.number)

test('settings: defaults, damaged data, changes, last list stays on', () => {
  const store = memory({ settings: '{"sort":"evil","stale":99,"own":false}' })
  let s = readSettings(store)
  assert.deepEqual([s.sort, s.stale, s.own, s.mine], ['updated', 7, false, true])
  s = changeSetting(changeSetting(s, 'sort'), 'stale')
  assert.deepEqual([s.sort, s.stale], ['oldest', 14])
  s = changeSetting(changeSetting(s, 'review'), 'mine')
  assert.deepEqual(queryOf(s).lists, ['mine'])
  saveSettings(store, s)
  assert.deepEqual(readSettings(store), s)
  for (const bad of ['{broken', 'null', '7']) assert.equal(readSettings(memory({ settings: bad })).sort, 'updated')
})

test('data saved by v1 loads; damaged data does not crash', () => {
  const v1 = { updatedAt: NOW, data: { review: list([{ repo: 'a/b', number: 1, title: 'x', draft: true }]), mine: list([]) } }
  const { data } = readCache(memory({ lastResult: JSON.stringify(v1) }))
  assert.equal(applySettings(data, readSettings(memory())).review.total, 1)
  assert.equal(oldestReview(data), null)
  for (const bad of ['{broken', 'null', '{}', '[]', '{"data":{"review":5}}']) {
    assert.equal(readCache(memory({ lastResult: bad })).data, undefined)
  }
})

test('sorting and hidden drafts apply to saved data at once', () => {
  const data = { review: list([item(1), item(3, { draft: true }), item(2)], 9), mine: list([item(5)]) }
  const s = readSettings(memory())
  assert.deepEqual(numbers(applySettings(data, s).review), [3, 2, 1])
  assert.deepEqual(numbers(applySettings(data, { ...s, sort: 'newest' }).review), [1, 2, 3])
  const hidden = applySettings(data, { ...s, sort: 'oldest', hideDrafts: true, mine: false })
  assert.deepEqual([numbers(hidden.review), hidden.review.total, hidden.mine], [[2, 1], 8, undefined])
  assert.deepEqual(numbers(data.review), [1, 3, 2]) // input unchanged
  assert.equal(oldestReview({ ...data, oldest: list([item(8)]) }).number, 8)
})

test('stale uses the last change', () => {
  assert.equal(isStale({ updated: sec - 7 * 86400 }, 7, NOW), true)
  assert.equal(isStale({ updated: sec - 6 * 86400 }, 7, NOW), false)
  assert.equal(isStale({}, 7, NOW), false)
})

test('news: new review requests and CI that turned failing', () => {
  const before = { review: list([item(1)]), mine: list([item(2), item(3, { ci: 'failing' }), item(4, { ci: 'unknown' })]) }
  const same = findNews(before, before, NOW)
  assert.deepEqual(same, { review: 0, failing: 0 })
  const fail = { ci: 'failing' }
  const after = { review: list([item(1), item(9)]), mine: list([item(2, fail), item(3, fail), item(4, fail), item(5, fail)]) }
  assert.deepEqual(findNews(before, after, NOW), { review: 1, failing: 1 })
  assert.deepEqual(findNews({}, after, NOW), { review: 0, failing: 0 }) // list was hidden before
  // The old list was cut, so only a recently changed PR counts as new.
  const cutList = { review: list([item(1)], 30) }
  const moved = { review: list([item(1), item(9, { updated: sec - 5000 }), item(10, { updated: sec })], 30) }
  assert.equal(findNews(cutList, moved, NOW).review, 1)
})

test('detail cache is per PR and limited to 20', () => {
  const store = memory()
  for (let n = 1; n <= 25; n++) saveDetail(store, { repo: 'a/b', number: n }, { n }, NOW + n)
  assert.equal(readDetail(store, { repo: 'a/b', number: 5 }), null)
  assert.deepEqual(readDetail(store, { repo: 'a/b', number: 6 }), { detail: { n: 6 }, at: NOW + 6 })
  assert.equal(Object.keys(JSON.parse(store.disk.details)).length, 20)
})
