// Watch side: one request through the phone, which may not answer at all.
const PHONE_TIMEOUT = 20000

export function ask(page, req, timeout = PHONE_TIMEOUT) {
  let timer
  const noPhone = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), timeout)
  })
  return Promise.race([page.request(req), noPhone])
    .catch((err) => ({ ok: false, error: 'no_phone', detail: String((err && err.message) || '') }))
    .then((result) => {
      clearTimeout(timer)
      return result || { ok: false, error: 'no_phone', detail: '' }
    })
}
