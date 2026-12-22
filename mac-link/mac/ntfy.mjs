// Optional push through ntfy (an outside service). Off unless you put a topic URL
// into ~/.mac-link/ntfy yourself. Sends one short line and nothing else.
import { durationText } from '../utils/shared.js'
import { fileIn, readText } from './store.mjs'

export function topicUrl() {
  const text = (readText(fileIn('ntfy')) || '').trim()
  return /^https?:\/\/[^\s]+$/i.test(text) ? text : null
}

export const ntfyMessage = (job) => `${job.code === 0 ? 'Xong' : 'Lỗi'}: ${job.name} (${durationText(job.ms)})`

// Never throws: a failed push must not change the result of the command.
export async function push(job, url = topicUrl(), fetchFn = fetch) {
  if (!url) return false
  try {
    const res = await fetchFn(url, {
      method: 'POST',
      body: ntfyMessage(job),
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      signal: AbortSignal.timeout(5000),
    })
    return res.ok
  } catch {
    return false
  }
}
