// Watch side: settings, saved data and the rules around them. Pure, no Zepp APIs.
// `store` is anything with getItem and setItem.

export const LISTS = ['review', 'mine', 'own']
const CACHE_KEY = 'lastResult' // same key as v1, whose data must still load
const DETAILS_KEY = 'details'
const SETTINGS_KEY = 'settings'
const MAX_DETAILS = 20

export const SORTS = ['updated', 'oldest', 'newest']
export const STALE_DAYS = [3, 7, 14, 30]
const DEFAULTS = {
  sort: 'updated', hideDrafts: false, review: true, mine: true, own: true, stale: 7, vibrate: true, auto: false,
}

function readObject(store, key) {
  try {
    const value = JSON.parse(store.getItem(key, '{}'))
    return value && typeof value === 'object' ? value : {}
  } catch (e) {
    return {}
  }
}

export function readSettings(store) {
  const s = { ...DEFAULTS, ...readObject(store, SETTINGS_KEY) }
  if (!SORTS.includes(s.sort)) s.sort = DEFAULTS.sort
  if (!STALE_DAYS.includes(s.stale)) s.stale = DEFAULTS.stale
  return s
}

const next = (values, value) => values[(values.indexOf(value) + 1) % values.length]

// One tap on a settings row. The last visible list cannot be turned off.
export function changeSetting(settings, name) {
  if (name === 'sort') return { ...settings, sort: next(SORTS, settings.sort) }
  if (name === 'stale') return { ...settings, stale: next(STALE_DAYS, settings.stale) }
  const changed = { ...settings, [name]: !settings[name] }
  return LISTS.some((list) => changed[list]) ? changed : settings
}

export const saveSettings = (store, settings) => store.setItem(SETTINGS_KEY, JSON.stringify(settings))

export const shownLists = (settings) => LISTS.filter((name) => settings[name])

// What the phone needs to know to build the search.
export const queryOf = (settings) =>
  ({ sort: settings.sort, hideDrafts: settings.hideDrafts, lists: shownLists(settings) })

// { data: { review, mine, own, oldest }, updatedAt, query, login, limit }, or {} when nothing usable is saved.
export function readCache(store) {
  const cache = readObject(store, CACHE_KEY)
  if (!cache.data || !cache.updatedAt) return {}
  const data = {}
  for (const name of [...LISTS, 'oldest']) {
    const list = cache.data[name]
    if (list && Array.isArray(list.items)) data[name] = list
  }
  return { ...cache, data }
}

export const saveCache = (store, cache) => store.setItem(CACHE_KEY, JSON.stringify(cache))

export const prKey = (pr) => `${pr.repo}#${pr.number}`

export const readDetail = (store, pr) => readObject(store, DETAILS_KEY)[prKey(pr)] || null

export function saveDetail(store, pr, detail, at) {
  const all = { ...readObject(store, DETAILS_KEY), [prKey(pr)]: { detail, at } }
  const newest = Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, MAX_DETAILS)
  store.setItem(DETAILS_KEY, JSON.stringify(Object.fromEntries(newest)))
}

export function findPr(data, pr) {
  for (const name of LISTS) {
    const found = data && data[name] && data[name].items.find((item) => prKey(item) === prKey(pr))
    if (found) return found
  }
  return null
}

const ORDER = {
  updated: (a, b) => b.updated - a.updated,
  newest: (a, b) => b.created - a.created,
  oldest: (a, b) => a.created - b.created,
}

// Applies the settings to saved data, so a change shows at once, even offline.
export function applySettings(data, settings) {
  const shown = {}
  for (const name of [...LISTS, 'oldest']) {
    if (!data || !data[name] || !settings[name === 'oldest' ? 'review' : name]) continue
    const { total, items } = data[name]
    const kept = items.filter((pr) => !(settings.hideDrafts && pr.draft))
    // v1 data has no dates and keeps its order.
    if (kept.every((pr) => pr.created)) kept.sort(ORDER[settings.sort])
    shown[name] = { total: total - (items.length - kept.length), items: kept }
  }
  return shown
}

export function oldestReview(data) {
  const items = [data.oldest, data.review].flatMap((list) => (list ? list.items : [])).filter((pr) => pr.created)
  return items.reduce((old, pr) => (!old || pr.created < old.created ? pr : old), null)
}

export const isStale = (pr, days, now) => !!pr.updated && now - pr.updated * 1000 >= days * 86400000

// What is new since the previous load: review requests, and CI that turned failing.
export function findNews(before, after, beforeAt) {
  const news = { review: 0, failing: 0 }
  if (before.review && after.review) {
    const known = before.review.items.map(prKey)
    const complete = before.review.total <= before.review.items.length
    news.review = after.review.items.filter((pr) => !known.includes(prKey(pr))
      // With a cut list, an old request may only have moved up into view.
      // The minute allows for watch and GitHub clocks that differ a little.
      && (complete || pr.updated * 1000 >= beforeAt - 60000)).length
  }
  for (const name of ['mine', 'own']) {
    if (!before[name] || !after[name]) continue
    const ci = {}
    before[name].items.forEach((pr) => { ci[prKey(pr)] = pr.ci })
    news.failing += after[name].items.filter((pr) =>
      pr.ci === 'failing' && ['passing', 'pending', 'none'].includes(ci[prKey(pr)])).length
  }
  return news
}
