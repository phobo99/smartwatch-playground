// HTTP server for the watch (through the phone). Every request needs "Authorization: Bearer <token>".
//   GET  /state      jobs, today's meetings, lists, volume
//   POST /control    { action }               one of CONTROLS in utils/shared.js
//   POST /tick       { list, text, done }
//   POST /note       { preset }               index into PRESETS
//   node mac/server.mjs [--port=8788] [--lan]
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { chmodSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { parseArgs } from 'node:util'
import { makeCalendar } from './calendar.mjs'
import { makeControl } from './control.mjs'
import { readJobs } from './jobs.mjs'
import { readLists, tickItem } from './lists.mjs'
import { addNote } from './notes.mjs'
import { ensureDir, fileIn } from './store.mjs'

const MAX_BODY = 2048
const sha256 = (text) => createHash('sha256').update(text).digest()

export function loadToken() {
  const file = fileIn('token')
  ensureDir()
  const fresh = randomBytes(16).toString('hex')
  try {
    writeFileSync(file, fresh + '\n', { flag: 'wx', mode: 0o600 })
    return { token: fresh, created: true, file }
  } catch (err) {
    if (err.code !== 'EEXIST') throw err
  }
  chmodSync(file, 0o600)
  const token = readFileSync(file, 'utf8').trim()
  if (token.length < 32) throw new Error(`Bad token in ${file}; delete the file to create a new one`)
  return { token, created: false, file }
}

function readBody(req) {
  return new Promise((resolve) => {
    let text = ''
    req.setEncoding('utf8')
    req.on('data', (chunk) => {
      text += chunk
      if (text.length > MAX_BODY) req.destroy()
    })
    req.on('end', () => {
      try {
        const data = JSON.parse(text)
        resolve(data && typeof data === 'object' && !Array.isArray(data) ? data : null)
      } catch {
        resolve(null)
      }
    })
    req.on('error', () => resolve(null))
    req.on('close', () => resolve(null)) // no-op after 'end'
  })
}

export function makeServer(token, { calendar = makeCalendar(), control = makeControl() } = {}) {
  const expected = sha256(`Bearer ${token}`)
  let controlBusy = false

  const routes = {
    'GET /state': async () => ({
      now: Date.now(), jobs: readJobs(), calendar: calendar.get(), lists: readLists(), audio: await control.audio(),
    }),
    'POST /control': async (body) => {
      if (controlBusy) return { result: 'busy' }
      controlBusy = true
      try {
        return await control.perform(String(body.action))
      } finally {
        controlBusy = false
      }
    },
    'POST /tick': async (body) => ({ result: tickItem(body.list, body.text, body.done) ? 'done' : 'failed' }),
    'POST /note': async (body) => ({ result: addNote(body.preset) ? 'done' : 'failed' }),
  }

  return createServer(async (req, res) => {
    const send = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(body))
    }
    // Hash both sides: equal lengths, and the compare time says nothing about the token.
    if (!timingSafeEqual(sha256(req.headers.authorization ?? ''), expected)) return send(401, { error: 'unauthorized' })
    const route = routes[`${req.method} ${req.url}`]
    if (!route) {
      const known = Object.keys(routes).some((r) => r.endsWith(` ${req.url}`))
      return send(known ? 405 : 404, { error: known ? 'method not allowed' : 'not found' })
    }
    const body = req.method === 'POST' ? await readBody(req) : {}
    if (!body) return send(400, { error: 'bad body' })
    try {
      send(200, await route(body))
    } catch (err) {
      console.error(err.message)
      send(500, { error: 'server error' })
    }
  })
}

// The Mac's private IPv4 address, Wi-Fi/Ethernet (en*) first.
export function lanAddress(interfaces = networkInterfaces()) {
  const isPrivate = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/
  return Object.entries(interfaces)
    .sort(([a], [b]) => b.startsWith('en') - a.startsWith('en'))
    .flatMap(([, list]) => list)
    .find((a) => a.family === 'IPv4' && !a.internal && isPrivate.test(a.address))?.address
}

function main() {
  const { values } = parseArgs({
    options: { lan: { type: 'boolean', default: false }, port: { type: 'string', default: '8788' } },
  })
  // Bind to one address rather than 0.0.0.0, so other interfaces stay closed.
  const host = values.lan ? lanAddress() : '127.0.0.1'
  if (!host) throw new Error('No private LAN address found. Is Wi-Fi connected?')

  const { token, created, file } = loadToken()
  const server = makeServer(token)
  server.on('error', (err) => {
    console.error(err.message)
    process.exit(1)
  })
  server.listen(Number(values.port), host, () => {
    console.log(`URL:   http://${host}:${server.address().port}`)
    console.log(created ? `Token: ${token}  (shown once, saved in ${file})` : `Token: saved in ${file}`)
    if (values.lan) console.log('Warning: plain http, anyone on this network can sniff the token.')
  })
}

if (import.meta.main) main()
