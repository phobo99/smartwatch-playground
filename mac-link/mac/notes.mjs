// Quick notes from the watch: a preset phrase with the time, appended to notes.md.
import { existsSync } from 'node:fs'
import { PRESETS } from '../utils/shared.js'
import { append, fileIn } from './store.mjs'

const pad = (n) => String(n).padStart(2, '0')
const stamp = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`

export const notesFile = () => fileIn('notes.md')

export function addNote(preset, now = Date.now()) {
  if (!Number.isInteger(preset) || !PRESETS[preset]) return null
  const head = existsSync(notesFile()) ? '' : '# Ghi chú từ đồng hồ\n\n'
  const line = `- ${stamp(new Date(now))} ${PRESETS[preset]}`
  append(notesFile(), `${head}${line}\n`)
  return line
}
