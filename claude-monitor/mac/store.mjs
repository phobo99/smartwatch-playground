// Files under ~/.claude-monitor (0700, files 0600), safe with parallel writers:
//   *.json   written to a temp file, then renamed
//   log/<kind>-<YYYY-MM-DD>.jsonl   only ever appended to, one short line at a time
import {
  appendFileSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync,
} from 'node:fs'
import { randomBytes } from 'node:crypto'
import { homedir } from 'node:os'
import path from 'node:path'

const MAX_LOG_BYTES = 2_000_000 // far above a busy day; stops a runaway writer

export const baseDir = () => process.env.CLAUDE_MONITOR_DIR || path.join(homedir(), '.claude-monitor')
const logDir = () => path.join(baseDir(), 'log')

export function writeJson(file, value) {
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  const tmp = `${file.replace(/\.json$/, '')}.${randomBytes(6).toString('hex')}.tmp`
  writeFileSync(tmp, JSON.stringify(value), { mode: 0o600 })
  renameSync(tmp, file)
}

export function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

export function namesIn(dir) {
  try {
    return readdirSync(dir)
  } catch {
    return [] // not created yet
  }
}

// Last write time in ms, or null when the file is gone.
export const mtime = (file) => statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? null

// Deletes files not touched for `ttl` ms.
export function prune(dir, ttl, now, pattern = /\.(json|tmp)$/) {
  for (const name of namesIn(dir)) {
    const file = path.join(dir, name)
    if (pattern.test(name) && now - (mtime(file) ?? now) > ttl) rmSync(file, { force: true })
  }
}

// Local calendar days: new Date(y, m, d) also gets daylight saving days right.
export function dayStart(ms, daysBack = 0) {
  const d = new Date(ms)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - daysBack).getTime()
}

export function dayKey(ms) {
  const d = new Date(ms)
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
}

// The first entry of a day also deletes logs older than `keepDays`.
export function appendLog(kind, keepDays, entry) {
  const file = path.join(logDir(), `${kind}-${dayKey(entry.t)}.jsonl`)
  const size = statSync(file, { throwIfNoEntry: false })?.size
  if (size > MAX_LOG_BYTES) return
  if (size === undefined) {
    mkdirSync(logDir(), { recursive: true, mode: 0o700 })
    const oldest = `${kind}-${dayKey(dayStart(entry.t, keepDays))}.jsonl`
    for (const name of namesIn(logDir())) {
      if (name.startsWith(`${kind}-`) && name < oldest) rmSync(path.join(logDir(), name), { force: true })
    }
  }
  appendFileSync(file, JSON.stringify(entry) + '\n', { mode: 0o600 })
}

// Entries of today and the `daysBack` days before it, oldest first.
export function readLog(kind, daysBack, now) {
  const entries = []
  for (let back = daysBack; back >= 0; back--) {
    let text = ''
    try {
      text = readFileSync(path.join(logDir(), `${kind}-${dayKey(dayStart(now, back))}.jsonl`), 'utf8')
    } catch {} // nothing happened that day
    for (const line of text.split('\n')) {
      try {
        const entry = JSON.parse(line)
        if (Number.isFinite(entry.t) && entry.t <= now) entries.push(entry)
      } catch {} // blank or damaged line
    }
  }
  return entries.sort((a, b) => a.t - b.t)
}
