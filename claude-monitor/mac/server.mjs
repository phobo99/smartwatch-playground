// Read-only HTTP server: GET /sessions with "Authorization: Bearer <token>".
//   node mac/server.mjs [--port=8787] [--lan]
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { snapshot } from './state.mjs'
import { baseDir } from './store.mjs'

const sha256 = (text) => createHash('sha256').update(text).digest()

export function loadToken() {
  const file = path.join(baseDir(), 'token')
  mkdirSync(baseDir(), { recursive: true, mode: 0o700 })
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

export function makeServer(token) {
  const expected = sha256(`Bearer ${token}`)
  return createServer((req, res) => {
    const send = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(body))
    }
    // Hash both sides: equal lengths, and the compare time says nothing about the token.
    if (!timingSafeEqual(sha256(req.headers.authorization ?? ''), expected)) {
      return send(401, { error: 'unauthorized' })
    }
    if (req.url !== '/sessions') return send(404, { error: 'not found' })
    if (req.method !== 'GET') return send(405, { error: 'method not allowed' })
    send(200, snapshot())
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
    options: { lan: { type: 'boolean', default: false }, port: { type: 'string', default: '8787' } },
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
