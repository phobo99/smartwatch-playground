// Pure logic of monthly bills and their reminders. store.js talks to the watch.
// A bill is { k: kind, d: due day 1-31, a: amount (0 = not set), p: 'YYYY-MM' paid month,
// e: { m: month, e: entry } logged when it was paid }.
import { daysIn, money, monthKey, shiftMonth } from './money.js'

export const KINDS = ['Điện', 'Nước', 'Internet', 'Điện thoại', 'Thẻ tín dụng', 'Tiền nhà', 'Bảo hiểm', 'Học phí']
export const MAX_BILLS = 8
export const MAX_ALARMS = 16
export const REMIND_HOUR = 9
export const EARLY_DAYS = 3
const DAY = 86400000

/** The due date of a bill in a month; day 31 means the last day of shorter months. */
export function dueDate(bill, ym) {
  const day = Math.min(bill.d, daysIn(ym))
  return new Date(Number(ym.slice(0, 4)), Number(ym.slice(5)) - 1, day)
}

const midnight = (now) => {
  const d = new Date(now)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}
const daysBetween = (from, to) => Math.round((to - from) / DAY)

/**
 * Where a bill stands today: { bill, ym (cycle), due (Date), days (until due, < 0 overdue), paid }.
 * Only this month counts; once it is paid (maybe ahead, from an early reminder) the next cycle follows.
 */
export function billStatus(bill, now) {
  const ym = monthKey(new Date(now))
  const paid = bill.p >= ym
  const cycle = paid ? shiftMonth(bill.p, 1) : ym
  const due = dueDate(bill, cycle)
  return { bill, ym: cycle, due, days: daysBetween(midnight(now), due.getTime()), paid }
}

/** Unpaid first by due date, then the paid ones. */
export const billList = (bills, now) =>
  bills.map((b) => billStatus(b, now)).sort((a, b) => a.paid - b.paid || a.due - b.due || a.bill.k - b.bill.k)

export function statusText(s) {
  if (s.paid) return 'Đã trả'
  if (s.days < 0) return `Trễ ${-s.days} ngày`
  if (s.days === 0) return 'Hạn hôm nay'
  if (s.days === 1) return 'Hạn ngày mai'
  return `Còn ${s.days} ngày`
}

// The two reminders of a cycle: 3 days before and on the day, at REMIND_HOUR.
function remindersOf(bill, ym) {
  const due = dueDate(bill, ym)
  const at = (days) => Math.floor(new Date(due.getFullYear(), due.getMonth(), due.getDate() - days, REMIND_HOUR).getTime() / 1000)
  return [{ time: at(EARLY_DAYS), early: true }, { time: at(0), early: false }]
}

function candidates(bills, cycles) {
  const all = []
  for (const bill of bills) {
    for (const cycle of cycles) {
      if (bill.p >= cycle) continue
      for (const r of remindersOf(bill, cycle)) all.push({ ...r, k: bill.k, ym: cycle })
    }
  }
  return all
}

/** The next alarm times (UTC seconds), soonest first, at most MAX_ALARMS. Bills due together share one. */
export function planAlarms(bills, now) {
  const times = []
  const ym = monthKey(new Date(now))
  candidates(bills, [ym, shiftMonth(ym, 1)]).forEach(({ time }) => {
    if (time * 1000 > now && times.indexOf(time) < 0) times.push(time)
  })
  return times.sort((a, b) => a - b).slice(0, MAX_ALARMS)
}

/** What an alarm at `time` should say, or null when everything due then is paid or gone. */
export function reminderAt(bills, time) {
  const at = monthKey(new Date(time * 1000))
  // The early reminder of next month's bill can fall in this month.
  const due = candidates(bills, [at, shiftMonth(at, 1)]).filter((r) => r.time === time)
  if (!due.length) return null
  const kinds = due.map((r) => r.k)
  const names = kinds.map((k) => KINDS[k]).join(', ')
  const { early, ym } = due[0]
  const date = dueDate(bills.find((b) => b.k === kinds[0]), ym)
  const when = `${date.getDate()}/${date.getMonth() + 1}`
  const one = kinds.length === 1 ? bills.find((b) => b.k === kinds[0]) : null
  const amount = one && one.a ? ` · ${money(one.a)}` : ''
  return {
    title: early ? `Còn ${EARLY_DAYS} ngày: ${names}` : `Hôm nay hạn trả ${names}`,
    content: early ? `Hạn ngày ${when}${amount}` : `Hạn ${when}${amount}. Trả rồi thì bấm Đã trả.`,
    // A button only when there is a single bill, so it is clear what it marks.
    paid: one ? { k: one.k, ym } : null,
  }
}

// ---- Saved settings ----

export function parseCfg(text) {
  let saved
  try {
    saved = JSON.parse(text)
  } catch (e) {
    saved = null
  }
  if (!saved || typeof saved !== 'object') saved = {}
  const budget = typeof saved.budget === 'number' && saved.budget > 0 ? Math.floor(saved.budget) : 0
  const seen = {}
  const bills = (Array.isArray(saved.bills) ? saved.bills : []).filter((b) => {
    const ok = b && KINDS[b.k] !== undefined && !seen[b.k] && b.d >= 1 && b.d <= 31
    if (ok) seen[b.k] = true
    return ok
  }).slice(0, MAX_BILLS).map((b) => ({
    k: b.k, d: Math.floor(b.d), a: typeof b.a === 'number' && b.a > 0 ? b.a : 0,
    p: typeof b.p === 'string' ? b.p : '', e: b.e && typeof b.e.m === 'string' && Array.isArray(b.e.e) ? b.e : null,
  }))
  const last = saved.last && typeof saved.last.m === 'string' && Array.isArray(saved.last.e) ? saved.last : null
  return { budget, bills, last, pruned: typeof saved.pruned === 'string' ? saved.pruned : '' }
}
