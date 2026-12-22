// Plan usage: the newest numbers, samples over time, chart series and pace estimate.
//   usage.json              { at, five_hour: { percent, resetsAt }, seven_day, sampled }
//   log/usage-<day>.jsonl   { t, five_hour: [percent, resetsAt], seven_day: [...] }
import path from 'node:path'
import { appendLog, baseDir, readJson, readLog, writeJson } from './store.mjs'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const SAMPLE_EVERY = 5 * MINUTE
const KEEP_DAYS = 8 // a 7-day window touches 8 calendar days
const SAME_WINDOW = MINUTE // reset times may wobble a little

// buckets: must match CHARTS in utils/view.js. lookback: the pace is measured over this
// long. minSpan: with less than this there is no estimate.
const WINDOWS = {
  five_hour: { span: 5 * HOUR, buckets: 30, lookback: HOUR, minSpan: 20 * MINUTE },
  seven_day: { span: 168 * HOUR, buckets: 28, lookback: 24 * HOUR, minSpan: 6 * HOUR },
}
const KEYS = Object.keys(WINDOWS)
const usageFile = () => path.join(baseDir(), 'usage.json')

// An idle session can report old numbers after a busy one reported new ones.
// Usage only grows inside one window, so keep the later window or the higher value.
function newer(old, next) {
  if (!Number.isFinite(next?.percent) || !Number.isFinite(next?.resetsAt)) return old
  if (!old || next.resetsAt - old.resetsAt > SAME_WINDOW) return next
  if (old.resetsAt - next.resetsAt > SAME_WINDOW) return old
  return next.percent >= old.percent ? next : old
}

export function recordUsage(limits, now) {
  const saved = readJson(usageFile()) ?? {}
  const usage = { at: now, sampled: saved.sampled }
  const sample = { t: now }
  for (const key of KEYS) {
    const { used_percentage: percent, resets_at } = limits[key] ?? {}
    usage[key] = newer(saved[key], { percent, resetsAt: resets_at * 1000 })
    if (usage[key]?.resetsAt > now) sample[key] = [Math.round(usage[key].percent * 10) / 10, usage[key].resetsAt]
  }
  const last = saved.sampled
  const changed = (key) => Math.floor(sample[key]?.[0]) !== Math.floor(last[key]?.[0])
    || Math.abs((sample[key]?.[1] ?? 0) - (last[key]?.[1] ?? 0)) > SAME_WINDOW
  const hasData = KEYS.some((key) => sample[key])
  if (hasData && (!last || now - last.t >= SAMPLE_EVERY || KEYS.some((key) => (sample[key] || last[key]) && changed(key)))) {
    usage.sampled = sample
    appendLog('usage', KEEP_DAYS, sample)
  }
  writeJson(usageFile(), usage)
}

// points: [t, percent] of one window, oldest first, never going down.
function pace(points, { percent, resetsAt }, { span, lookback, minSpan }, now) {
  if (points.length < 3 || percent >= 100) return undefined
  const start = resetsAt - span
  let from = [start, 0] // every window starts empty
  if (now - lookback > start) {
    const before = points.findLast(([t]) => t <= now - lookback)
    from = before ? [now - lookback, before[1]] : points[0]
  }
  if (now - from[0] < minSpan) return undefined
  const perMs = (percent - from[1]) / (now - from[0])
  const full = perMs > 0 ? Math.round(now + (100 - percent) / perMs) : Infinity
  return full < resetsAt ? full : 0
}

// Returns { usage, chart }.
//   usage: null | { at, five_hour?, seven_day? }; windows that already reset are left out,
//          their percentage no longer means anything
//   chart: per live window { v: [percent per bucket so far, -1 = unknown],
//          pace?: time it reaches 100%, or 0 = lasts until the reset }
export function readUsage(now = Date.now()) {
  const saved = readJson(usageFile())
  if (!saved) return { usage: null, chart: {} }
  const samples = readLog('usage', KEEP_DAYS, now)
  const usage = { at: saved.at }
  const chart = {}
  for (const key of KEYS) {
    const all = samples.filter((s) => s[key]).map((s) => ({ t: s.t, percent: s[key][0], resetsAt: s[key][1] }))
    // The log also covers a higher value lost when two writers replaced usage.json at once.
    const current = all.reduce(newer, saved[key])
    if (!(current?.resetsAt > now)) continue
    usage[key] = { percent: current.percent, resetsAt: current.resetsAt }

    let top = 0
    const points = all
      .filter((s) => Math.abs(s.resetsAt - current.resetsAt) <= SAME_WINDOW)
      .map((s) => [s.t, (top = Math.max(top, s.percent))])
    const { span, buckets } = WINDOWS[key]
    const start = current.resetsAt - span
    const step = span / buckets
    const count = Math.min(buckets, Math.max(0, Math.floor((now - start) / step) + 1))
    const v = Array.from({ length: count }, (_, i) =>
      Math.round(points.findLast(([t]) => t < start + (i + 1) * step)?.[1] ?? -1))
    chart[key] = { v, pace: pace(points, current, WINDOWS[key], now) }
  }
  return { usage, chart }
}
