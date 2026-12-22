import test from 'node:test'
import assert from 'node:assert/strict'
import { fetchSessions } from '../utils/client.js'

const config = { url: 'http://mac:8787', token: 't' }
const run = (body) => fetchSessions(config, async () => ({ body }))

test('works when fetch responses carry no status', async () => {
  const ok = await run('{"now":1000,"sessions":[{"id":"a","project":"p","state":"done","ts":0}]}')
  assert.equal(ok.ok, true)
  assert.equal(ok.sessions[0].age, 1)
  assert.equal((await run('{"error":"unauthorized"}')).error, 'unauthorized')
  assert.equal((await run({ error: 'unauthorized' })).error, 'unauthorized')
  assert.equal((await run('<html>')).error, 'bad_response')
  assert.equal((await run(undefined)).error, 'bad_response')
})
