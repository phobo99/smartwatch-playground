// Phone side: calls the Mac server and turns every outcome into one plain object.
//   { ok: true, ms, ...data }   { ok: false, error, detail, ms }
//   error: no_config | unauthorized | unreachable | bad_response | bad_request
import { CONTROLS, PRESETS } from './shared.js'

const TIMEOUT = 10000
const MAX_JOBS = 10
const MAX_EVENTS = 6
const MAX_LISTS = 4
const MAX_ITEMS = 40
const CAL_STATUS = ['ok', 'loading', 'undecided', 'denied', 'restricted', 'write_only', 'error']

export function baseUrl(input) {
  let url = String(input || '').trim().replace(/\/+$/, '')
  if (!url) return ''
  if (!/^https?:\/\//i.test(url)) url = `http://${url}`
  return url.replace(/\/state$/, '')
}

const str = (v, max) => String(v == null ? '' : v).slice(0, max)
const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null)

// Times come on the Mac's clock; `shift` moves them onto the phone's (and so the watch's).
export function parseState(data, phoneNow) {
  if (!data || !Array.isArray(data.jobs) || !Array.isArray(data.lists) || !data.calendar) throw new Error('shape')
  const shift = num(data.now) === null ? 0 : phoneNow - data.now
  const jobs = data.jobs
    .filter((j) => j && num(j.end) !== null && num(j.ms) !== null)
    .slice(0, MAX_JOBS)
    .map((j) => ({ id: j.end, name: str(j.name, 40), end: j.end + shift, ms: j.ms, code: num(j.code) === null ? 1 : j.code }))
  const cal = data.calendar
  const calendar = {
    status: CAL_STATUS.indexOf(cal.status) >= 0 ? cal.status : 'error',
    events: (Array.isArray(cal.events) ? cal.events : [])
      .filter((e) => e && num(e.start) !== null && num(e.end) !== null)
      .slice(0, MAX_EVENTS)
      .map((e) => ({ title: str(e.title, 40), start: e.start + shift, end: e.end + shift })),
  }
  const lists = data.lists
    .filter((l) => l && typeof l.name === 'string' && Array.isArray(l.items))
    .slice(0, MAX_LISTS)
    .map((l) => ({
      name: str(l.name, 24),
      items: l.items.filter((i) => i && i.text).slice(0, MAX_ITEMS).map((i) => ({ text: str(i.text, 60), done: i.done === true })),
    }))
  const a = data.audio
  const audio = a ? { volume: num(a.volume), muted: a.muted === true } : null
  return { jobs, calendar, lists, audio }
}

export function call(config, { path, method = 'GET', body }, fetchFn, timeout = TIMEOUT) {
  const base = baseUrl(config.url)
  const token = String(config.token || '').trim()
  if (!base || !token) return Promise.resolve({ ok: false, error: 'no_config', detail: '', ms: 0 })

  const start = Date.now()
  const fail = (error, detail) => ({ ok: false, error, detail: String(detail).slice(0, 60), ms: Date.now() - start })
  let timer
  const expired = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), timeout)
  })
  const headers = { Authorization: `Bearer ${token}` }
  if (body) headers['Content-Type'] = 'application/json'
  // The then() wrapper also catches a fetch that throws at once, e.g. for blocked http.
  const request = Promise.resolve().then(() =>
    fetchFn({ url: base + path, method, headers, ...(body && { body: JSON.stringify(body) }) }),
  )
  return Promise.race([request, expired]).then(
    (res) => {
      clearTimeout(timer)
      if (!res) return fail('bad_response', 'phản hồi rỗng')
      // Zepp only documents `body`, so `status` may be missing; then the body decides.
      const { status } = res
      const text = typeof res.body === 'string' ? res.body : JSON.stringify(res.body)
      if (status === 401 || (status === undefined && text === '{"error":"unauthorized"}')) return fail('unauthorized', 'HTTP 401')
      if (status !== undefined && status !== 200) return fail('bad_response', `HTTP ${status}`)
      try {
        const data = typeof res.body === 'string' ? JSON.parse(res.body) : res.body
        if (!data || typeof data !== 'object') throw new Error('empty')
        return { ok: true, ms: Date.now() - start, data }
      } catch (err) {
        return fail('bad_response', 'không phải JSON đúng')
      }
    },
    (err) => {
      clearTimeout(timer)
      return fail('unreachable', (err && err.message) || err || '')
    },
  )
}

export function fetchState(config, fetchFn, timeout) {
  return call(config, { path: '/state' }, fetchFn, timeout).then((r) => {
    if (!r.ok) return r
    try {
      return { ok: true, ms: r.ms, ...parseState(r.data, Date.now()) }
    } catch (err) {
      return { ok: false, error: 'bad_response', detail: 'không phải server Mac Link', ms: r.ms }
    }
  })
}

// Only known fields are passed on, so the watch cannot send the Mac anything else.
export function actionRequest(req) {
  if (req.method === 'CONTROL' && CONTROLS.indexOf(req.action) >= 0) {
    return { path: '/control', method: 'POST', body: { action: req.action } }
  }
  if (req.method === 'NOTE' && PRESETS[req.preset] !== undefined && req.preset === Math.floor(req.preset)) {
    return { path: '/note', method: 'POST', body: { preset: req.preset } }
  }
  if (req.method === 'TICK' && typeof req.list === 'string' && typeof req.text === 'string' && typeof req.done === 'boolean') {
    return { path: '/tick', method: 'POST', body: { list: req.list, text: req.text, done: req.done } }
  }
  return null
}

// -> { ok: true, ms, result, audio } where result is done | permission | failed | busy | unknown
export function sendAction(config, req, fetchFn, timeout) {
  const options = actionRequest(req)
  if (!options) return Promise.resolve({ ok: false, error: 'bad_request', detail: '', ms: 0 })
  return call(config, options, fetchFn, timeout).then((r) => {
    if (!r.ok) return r
    const a = r.data.audio
    return {
      ok: true, ms: r.ms, result: typeof r.data.result === 'string' ? r.data.result : 'failed',
      audio: a ? { volume: num(a.volume), muted: a.muted === true } : null,
    }
  })
}
