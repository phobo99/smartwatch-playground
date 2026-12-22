// Which finished jobs are new since the app last looked. `id` is the end time on the
// Mac's clock, so it does not move between requests.
import { durationText } from './shared.js'

export const SEEN_KEY = 'v1.seenJobs'

export function parseSeen(text) {
  const n = Number(text)
  return text !== '' && text != null && isFinite(n) ? n : null
}

export const jobMessage = (job) => `${job.code === 0 ? 'Xong' : 'Lỗi'}: ${job.name} (${durationText(job.ms)})`

// The first look ever only remembers; it does not buzz for old jobs.
export function checkJobs(seen, jobs, vibrate) {
  const newest = jobs.reduce((max, j) => Math.max(max, j.id), seen === null ? 0 : seen)
  if (seen === null) return { seen: newest, messages: [] }
  const fresh = jobs.filter((j) => j.id > seen && (vibrate === 'all' || (vibrate === 'fail' && j.code !== 0)))
  return { seen: newest, messages: fresh.map(jobMessage) }
}
