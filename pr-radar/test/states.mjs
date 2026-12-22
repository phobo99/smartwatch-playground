// Every screen and state, built by the real view code. Used by the layout tests and the mockups.
import { loadDetail, loadPrs } from '../utils/github.js'
import { readSettings } from '../utils/model.js'
import { buildDetail, buildHome, buildList, buildSettings, buildWidget } from '../utils/view.js'
import { detail, empty, full, github, memory, NOW, pr, list, reply, TOKEN } from './fixtures.mjs'

const load = async (body) => {
  const { data, login, limit } = await loadPrs({ token: TOKEN, now: NOW, fetch: async () => reply(body) })
  return { data, login, limit, updatedAt: NOW - 120000, ms: 1840 }
}
const settings = readSettings(memory())
const base = { settings, error: null, loading: false }
const loaded = { ...base, ...await load(full) }
const none = { ...base, ...await load(empty) }
const crowd = list(Array.from({ length: 15 }, (_, i) =>
  pr(12345 + i, 'W'.repeat(90), `mai-demo/${'w'.repeat(40)}`, 700, 650,
    { statusCheckRollup: { state: ['FAILURE', 'PENDING', 'SUCCESS'][i % 3] }, author: { login: 'w'.repeat(39) }, reviewDecision: 'CHANGES_REQUESTED' })), 1234)
const crowded = { ...base, ...await load({ data: { ...full.data, review: crowd, mine: crowd, own: crowd } }) }
crowded.login = 'w'.repeat(39)
const v1 = { ...base, updatedAt: NOW, data: {
  review: { total: 1, items: [{ repo: 'a/b', number: 1, title: 'cũ', draft: false }] },
  mine: { total: 1, items: [{ repo: 'a/b', number: 2, title: 'cũ', draft: true, ci: 'passing' }] },
} }

const target = { repo: 'mai-demo/web-shop', number: 402 }
const summary = loaded.data.mine.items[1]
const { detail: d } = await loadDetail({ token: TOKEN, ...target, now: NOW, fetch: async (o) => github(o) })
const saved = { detail: d, at: NOW - 180000 }
const one = { settings, pr: target, summary, saved, error: null, loading: false }
const wide = { ...d, repo: `${'w'.repeat(39)}/${'w'.repeat(100)}`, author: 'w'.repeat(39), title: 'W'.repeat(200), head: 'w'.repeat(60), labels: Array(6).fill('w'.repeat(30)), added: 1234567, removed: 1234567 }

export const errors = ['no_token', 'auth', 'rate', 'network', 'forbidden', 'filter', 'phone', 'github', 'missing']
  .map((code) => ({ code, ...(code === 'rate' && { retryAt: NOW + 900000 }) }))
export const S = { settings, base, loaded, none, crowded, v1, one, saved, d }

export const homes = {
  loaded, none, crowded, v1,
  first: { ...base, loading: true },
  refreshing: { ...loaded, loading: true },
  news: { ...loaded, news: { review: 1, failing: 2 } },
  one_list: { ...loaded, settings: { ...settings, review: false, mine: false, auto: true } },
  low: { ...loaded, limit: { ...loaded.limit, remaining: 12 } },
  ...Object.fromEntries(errors.flatMap((error) => [[error.code, { ...base, error }], [`${error.code}+data`, { ...loaded, error }]])),
}
export const pages = {
  ...Object.fromEntries(['review', 'mine', 'own'].map((name) => [`list ${name}`, buildList(name, loaded, NOW)])),
  'list crowded': buildList('mine', crowded, NOW),
  'list empty': buildList('review', none, NOW),
  'list nothing': buildList('review', base, NOW),
  'list v1': buildList('mine', v1, NOW),
  detail: buildDetail(one, NOW),
  'detail loading': buildDetail({ ...one, saved: null, loading: true }, NOW),
  'detail unknown': buildDetail({ ...one, saved: null, summary: null, error: errors[8] }, NOW),
  'detail stale': buildDetail({ ...one, error: errors[6] }, NOW),
  'detail refused': buildDetail({ ...one, saved: { ...saved, detail: { ...d, ci: 'unknown', decision: 'unknown', labels: [], comments: null, denied: ['labels', 'totalCommentsCount'] } } }, NOW),
  'detail merged': buildDetail({ ...one, saved: { ...saved, detail: { ...d, state: 'merged', labels: [], draft: true } } }, NOW),
  'detail wide': buildDetail({ ...one, pr: wide, saved: { detail: wide, at: NOW } }, NOW),
  settings: buildSettings(settings),
  'settings changed': buildSettings({ ...settings, sort: 'oldest', stale: 30, hideDrafts: true, own: false, auto: true }),
}
export const widgets = {
  widget: buildWidget(loaded, NOW),
  'widget empty': buildWidget(none, NOW),
  'widget first': buildWidget(base, NOW),
  'widget crowded': buildWidget(crowded, NOW),
  'widget v1': buildWidget(v1, NOW),
}
export const homeOps = Object.fromEntries(Object.entries(homes).map(([name, state]) => [name, buildHome(state, NOW)]))
