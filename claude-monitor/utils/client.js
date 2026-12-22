// Phone side: call the Mac server and turn every outcome into one plain object.
//   { ok: true, ms, usage, chart, today, sessions: [{ id, project, state, ts, age, info, tl, waited }] }
//   { ok: false, error, detail, ms }
//   error: no_config | unauthorized | unreachable | bad_response
const TIMEOUT = 10000
const MAX_SESSIONS = 20
const STATES = ['waiting', 'running', 'done']
// Shown on the watch's Kết nối screen, to tell which phone code is running.
export const PHONE_VERSION = '3.0.2'

export function sessionsUrl(input) {
  let url = String(input || '').trim().replace(/\/+$/, '')
  if (!url) return ''
  if (!/^https?:\/\//i.test(url)) url = `http://${url}`
  return url.endsWith('/sessions') ? url : `${url}/sessions`
}

function parseBody(body) {
  const data = typeof body === 'string' ? JSON.parse(body) : body
  // What actually arrived: phone code version, body type, and the server's top-level fields.
  const diag = { phone: PHONE_VERSION, body: typeof body, keys: Object.keys(data).join(',').slice(0, 60) }
  const sessions = data.sessions
    .filter((s) => s && s.id && STATES.indexOf(s.state) >= 0)
    .sort((a, b) => STATES.indexOf(a.state) - STATES.indexOf(b.state) || b.ts - a.ts)
    .slice(0, MAX_SESSIONS)
    .map((s) => ({
      id: String(s.id),
      project: String(s.project),
      state: s.state,
      ts: s.ts,
      age: Math.max(0, Math.round((data.now - s.ts) / 1000)), // seconds, on the Mac's clock
      info: s.info || null,
      tl: s.tl,
      waited: s.waited,
    }))
  // An older server sends no chart and no today.
  return { usage: data.usage || null, chart: data.chart || null, today: data.today || null, sessions, diag }
}

export function fetchSessions(config, fetchFn, timeout = TIMEOUT) {
  const url = sessionsUrl(config.url)
  const token = String(config.token || '').trim()
  if (!url || !token) return Promise.resolve({ ok: false, error: 'no_config', detail: '', ms: 0 })

  const start = Date.now()
  const fail = (error, detail) => ({
    ok: false, error, detail: String(detail).slice(0, 60), ms: Date.now() - start,
  })
  let timer
  const expired = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), timeout)
  })
  // The then() wrapper also catches a fetch that throws at once, e.g. for blocked http.
  const request = Promise.resolve().then(() =>
    fetchFn({ url, method: 'GET', headers: { Authorization: `Bearer ${token}`, 'X-Monitor-Client': `phone-${PHONE_VERSION}` } }),
  )
  return Promise.race([request, expired]).then(
    (res) => {
      clearTimeout(timer)
      if (!res) return fail('bad_response', 'phản hồi rỗng')
      // Zepp only documents `body`, so `status` may be missing; then the body decides.
      const { status, body } = res
      const text = typeof body === 'string' ? body : JSON.stringify(body)
      if (status === 401 || (status === undefined && text === '{"error":"unauthorized"}')) {
        return fail('unauthorized', 'HTTP 401')
      }
      if (status !== undefined && status !== 200) return fail('bad_response', `HTTP ${status}`)
      try {
        return { ok: true, ms: Date.now() - start, ...parseBody(res.body) }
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
