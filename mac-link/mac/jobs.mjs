// Finished commands: one JSON line each in jobs.jsonl, newest last.
import { statSync } from 'node:fs'
import { cleanText } from '../utils/shared.js'
import { append, fileIn, readText, writeAtomic } from './store.mjs'

const MAX_BYTES = 64_000
const KEEP = 50
const jobsFile = () => fileIn('jobs.jsonl')

// A name that says what ran without leaking arguments: "npm test", "cargo build".
export function jobName(argv) {
  const words = argv.slice(0, 2).map((w) => w.split('/').pop())
  return cleanText(words.join(' ')).slice(0, 40) || 'lệnh'
}

export function recordJob({ name, start, end, code }) {
  const job = { name: cleanText(name).slice(0, 40), start, end, ms: end - start, code }
  const size = statSync(jobsFile(), { throwIfNoEntry: false })?.size ?? 0
  if (size > MAX_BYTES) {
    const lines = (readText(jobsFile()) || '').trim().split('\n').slice(-KEEP)
    writeAtomic(jobsFile(), lines.join('\n') + '\n')
  }
  append(jobsFile(), JSON.stringify(job) + '\n')
  return job
}

// Newest first.
export function readJobs(limit = 10) {
  const jobs = []
  for (const line of (readText(jobsFile()) || '').split('\n')) {
    try {
      const j = JSON.parse(line)
      if (j && typeof j.name === 'string' && Number.isFinite(j.end) && Number.isFinite(j.ms) && Number.isInteger(j.code)) {
        jobs.push({ name: cleanText(j.name).slice(0, 40), end: j.end, ms: Math.max(0, j.ms), code: j.code })
      }
    } catch {} // blank or damaged line
  }
  return jobs.sort((a, b) => b.end - a.end).slice(0, limit)
}
