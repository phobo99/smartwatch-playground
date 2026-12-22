// Runs only on temporary files; HOME points there too, so the real settings are out of reach.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const home = mkdtempSync(path.join(tmpdir(), 'claude-monitor-test-'))
const dir = path.join(home, 'conf')
const file = path.join(dir, 'settings.json')
beforeEach(() => {
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir)
})
after(() => rmSync(home, { recursive: true, force: true }))

const run = (...args) => {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('../mac/setup.mjs', import.meta.url)), ...args], {
    encoding: 'utf8', env: { PATH: process.env.PATH, HOME: home, CLAUDE_SETTINGS_FILE: file },
  })
  return { code: r.status, out: r.stdout + r.stderr }
}
const read = () => JSON.parse(readFileSync(file, 'utf8'))
const mine = {
  env: { API_KEY: 'SECRET' }, model: 'opus',
  hooks: { Stop: [{ hooks: [{ type: 'command', command: 'say SECRET' }] }], PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'x' }] }] },
  permissions: { allow: ['Bash(ls)'] },
}
const save = (value, indent = 4) => writeFileSync(file, JSON.stringify(value, null, indent) + '\n')

test('dry run prints only its own part and writes nothing', () => {
  save(mine)
  const before = readFileSync(file, 'utf8')
  const { code, out } = run()
  assert.equal(code, 0)
  assert.match(out, /statusline\.mjs/)
  assert.match(out, /UserPromptSubmit/)
  assert.doesNotMatch(out, /SECRET|opus|Bash/)
  assert.equal(readFileSync(file, 'utf8'), before)
  assert.deepEqual(readdirSync(dir), ['settings.json'])
})

test('apply keeps everything else, backs up, keeps the mode, and is idempotent', () => {
  save(mine)
  chmodSync(file, 0o640)
  const before = readFileSync(file, 'utf8')
  assert.equal(run('--apply').code, 0)
  const now = read()
  assert.deepEqual([now.env, now.model, now.permissions], [mine.env, mine.model, mine.permissions])
  assert.deepEqual([now.hooks.Stop[0], now.hooks.Stop.length], [mine.hooks.Stop[0], 2])
  assert.deepEqual(now.hooks.PreToolUse.map((g) => g.matcher), ['Bash', 'AskUserQuestion'])
  assert.equal(Object.keys(now.hooks).length, 8)
  assert.equal(statSync(file).mode & 0o777, 0o640)
  assert.match(readFileSync(file, 'utf8'), /^\{\n {4}"env"/)
  const backups = readdirSync(dir).filter((name) => name.includes('.backup-'))
  assert.equal(backups.length, 1)
  assert.equal(readFileSync(path.join(dir, backups[0]), 'utf8'), before)
  assert.equal(statSync(path.join(dir, backups[0])).mode & 0o777, 0o640)

  const applied = readFileSync(file, 'utf8')
  assert.match(run('--apply').out, /Không có gì/)
  assert.equal(readFileSync(file, 'utf8'), applied)
  assert.equal(readdirSync(dir).length, 2)

  assert.match(run('--remove').out, /Chạy thử/) // dry run by default
  assert.equal(readFileSync(file, 'utf8'), applied)
  assert.equal(run('--remove', '--apply').code, 0)
  assert.equal(readFileSync(file, 'utf8'), before) // exactly as it was
  assert.match(run('--remove', '--apply').out, /Không có gì/)
})

test('remove leaves a foreign status line and hooks sharing our group', () => {
  save({})
  run('--apply')
  const settings = read()
  settings.statusLine = { type: 'command', command: 'other' }
  settings.hooks.Stop[0].hooks.push({ type: 'command', command: 'theirs' })
  save(settings)
  run('--remove', '--apply')
  assert.deepEqual(read(), { statusLine: settings.statusLine, hooks: { Stop: [{ hooks: [{ type: 'command', command: 'theirs' }] }] } })
})

test('a different status line is replaced only when told', () => {
  const statusLine = { type: 'command', command: 'echo SECRET' }
  save({ statusLine })
  const refused = run('--apply')
  assert.equal(refused.code, 1)
  assert.doesNotMatch(refused.out, /SECRET/)
  assert.deepEqual(read(), { statusLine })
  assert.deepEqual(readdirSync(dir), ['settings.json'])
  run('--apply', '--keep-statusline')
  assert.deepEqual([read().statusLine, Object.keys(read().hooks).length], [statusLine, 8])
  run('--apply', '--replace-statusline')
  assert.match(read().statusLine.command, /statusline\.mjs/)
})

test('invalid or unexpected content is refused and left alone', () => {
  for (const text of ['{"a": SECRET', '', '[]', 'null', '// c\n{}', '{"hooks":[]}', '{"hooks":{"Stop":{}}}', '{"hooks":{"Stop":[{}]}}']) {
    writeFileSync(file, text)
    for (const args of [['--apply'], ['--remove', '--apply']]) {
      const { code, out } = run(...args)
      assert.equal(code, 1, text)
      assert.doesNotMatch(out, /SECRET/)
    }
    assert.equal(readFileSync(file, 'utf8'), text)
    assert.deepEqual(readdirSync(dir), ['settings.json'])
  }
  assert.equal(run('--aply').code, 1) // a typo must not become a plain run
})

test('creates a private file when there is none, and writes through a symlink', () => {
  const other = path.join(dir, 'new', 'settings.json')
  assert.equal(run('--apply', `--file=${other}`).code, 0)
  assert.equal(statSync(other).mode & 0o777, 0o600)
  assert.ok(!existsSync(file))

  const real = path.join(dir, 'real.json')
  writeFileSync(real, '{}')
  symlinkSync(real, file)
  assert.equal(run('--apply').code, 0)
  assert.ok(lstatSync(file).isSymbolicLink())
  assert.ok(JSON.parse(readFileSync(real, 'utf8')).statusLine)
})
