// Files under ~/.mac-link (0700, files 0600). MAC_LINK_DIR moves it, e.g. for tests.
//   token          made by the server
//   jobs.jsonl     finished commands, one line each (mac/notify.mjs)
//   lists/*.json   lists for the watch (mac/list.mjs or by hand)
//   notes.md       quick notes from the watch
//   ntfy           optional: a ntfy topic URL you create yourself
import { appendFileSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { homedir } from 'node:os'
import path from 'node:path'

export const baseDir = () => process.env.MAC_LINK_DIR || path.join(homedir(), '.mac-link')
export const fileIn = (...parts) => path.join(baseDir(), ...parts)

export function ensureDir(dir = baseDir()) {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
}

export function readText(file) {
  try {
    return readFileSync(file, 'utf8')
  } catch {
    return null
  }
}

export function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

// Temp file then rename, so a reader never sees half a file.
export function writeAtomic(file, text) {
  ensureDir(path.dirname(file))
  const tmp = `${file}.${randomBytes(6).toString('hex')}.tmp`
  writeFileSync(tmp, text, { mode: 0o600 })
  renameSync(tmp, file)
}

export const writeJson = (file, value) => writeAtomic(file, JSON.stringify(value, null, 2) + '\n')

export function append(file, text) {
  ensureDir(path.dirname(file))
  appendFileSync(file, text, { mode: 0o600 })
}

export function namesIn(dir) {
  try {
    return readdirSync(dir)
  } catch {
    return []
  }
}
