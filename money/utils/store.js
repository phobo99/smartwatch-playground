// Saved data and alarms, shared by the pages, the swipe widget and the app service.
// Keys carry a version so later releases can read or migrate them:
//   v1.cfg            budget, bills, the last entry (for undo)
//   v1.m.YYYY-MM      entries of one month
//   v1.alarms         alarms this app has set: { list: [{ t, id }], failed }
import { cancel, getAllAlarms, REPEAT_ONCE, set } from '@zos/alarm'
import { queryPermission, requestPermission } from '@zos/app'
import { LocalStorage } from '@zos/storage'
import { BILL_CATEGORY, entryFor, findEntry, KEEP_MONTHS, monthKey, parseEntries, shiftMonth, summarize } from './money.js'
import { billList, billStatus, MAX_BILLS, parseCfg, planAlarms } from './bills.js'

const CFG = 'v1.cfg'
const ALARMS = 'v1.alarms'
const MONTH = (ym) => `v1.m.${ym}`
export const SERVICE = 'app-service/bills'
const PERMISSIONS = ['device:os.alarm', 'device:os.notification']

// A LocalStorage instance keeps what it read in memory, so each read uses a new one
// to see what another page, the widget or the service saved.
const storage = () => new LocalStorage()

export const loadCfg = () => parseCfg(storage().getItem(CFG, ''))
const saveCfg = (cfg) => storage().setItem(CFG, JSON.stringify(cfg))
export const loadMonth = (ym) => parseEntries(storage().getItem(MONTH(ym), ''))
const saveMonth = (ym, entries) => storage().setItem(MONTH(ym), JSON.stringify(entries))

function loadAlarms() {
  try {
    const saved = JSON.parse(storage().getItem(ALARMS, ''))
    return { list: Array.isArray(saved.list) ? saved.list : [], failed: saved.failed || 0 }
  } catch (e) {
    return { list: [], failed: 0 }
  }
}

// Months older than KEEP_MONTHS are removed once a month.
function prune(cfg, now) {
  const ym = monthKey(new Date(now))
  if (cfg.pruned === ym) return
  const s = storage()
  for (let i = KEEP_MONTHS; i < KEEP_MONTHS + 24; i++) s.removeItem(MONTH(shiftMonth(ym, -i)))
  cfg.pruned = ym
}

/** Everything the screens need. */
export function load(now = Date.now()) {
  const cfg = loadCfg()
  const ym = monthKey(new Date(now))
  const months = {}
  for (let i = 0; i < 6; i++) months[shiftMonth(ym, -i)] = loadMonth(shiftMonth(ym, -i))
  return { cfg, ...summarize(months, cfg, now), bills: billList(cfg.bills, now), alarms: alarmState(cfg) }
}

function addTo(cat, amount, now) {
  const ym = monthKey(new Date(now))
  const entry = entryFor(cat, amount, now)
  saveMonth(ym, [...loadMonth(ym), entry])
  return { m: ym, e: entry }
}

function removeFrom(ym, entry) {
  const entries = loadMonth(ym)
  const i = findEntry(entries, entry)
  if (i < 0) return false
  entries.splice(i, 1)
  saveMonth(ym, entries)
  return true
}

export function addEntry(cat, amount, now = Date.now()) {
  if (!(amount > 0)) return
  const cfg = loadCfg()
  cfg.last = addTo(cat, amount, now)
  prune(cfg, now)
  saveCfg(cfg)
}

/** Removes the entry saved last, once. */
export function undoLast() {
  const cfg = loadCfg()
  if (!cfg.last) return
  removeFrom(cfg.last.m, cfg.last.e)
  cfg.last = null
  saveCfg(cfg)
}

export function deleteEntry(ym, entry) {
  removeFrom(ym, entry)
}

export function setBudget(amount) {
  const cfg = loadCfg()
  cfg.budget = Math.max(0, amount)
  saveCfg(cfg)
}

// ---- Bills ----

function changeBills(change, now = Date.now()) {
  const cfg = loadCfg()
  change(cfg, now)
  saveCfg(cfg)
  syncAlarms(now)
}

export function addBill(k, now = Date.now()) {
  changeBills((cfg) => {
    if (cfg.bills.length >= MAX_BILLS || cfg.bills.some((b) => b.k === k)) return
    cfg.bills.push({ k, d: Math.min(28, new Date(now).getDate()), a: 0, p: '', e: null })
  }, now)
}

export function updateBill(k, patch) {
  changeBills((cfg) => {
    cfg.bills = cfg.bills.map((b) => (b.k === k ? { ...b, ...patch } : b))
  })
}

export function removeBill(k) {
  changeBills((cfg) => {
    cfg.bills = cfg.bills.filter((b) => b.k !== k)
  })
}

/** Marks a cycle paid (this one by default) and logs the amount as Hoá đơn when it is set. */
export function payBill(k, ym, now = Date.now()) {
  changeBills((cfg) => {
    cfg.bills = cfg.bills.map((b) => {
      if (b.k !== k) return b
      const cycle = ym || billStatus(b, now).ym
      if (b.p >= cycle) return b
      return { ...b, p: cycle, e: b.a ? addTo(BILL_CATEGORY, b.a, now) : null }
    })
  }, now)
}

/** Takes back the last payment, and the entry it logged. */
export function unpayBill(k) {
  changeBills((cfg) => {
    cfg.bills = cfg.bills.map((b) => {
      if (b.k !== k || !b.p) return b
      if (b.e) removeFrom(b.e.m, b.e.e)
      return { ...b, p: shiftMonth(b.p, -1), e: null }
    })
  })
}

// ---- Alarms ----

export const isAllowed = () => queryPermission({ permissions: PERMISSIONS }).every((r) => r !== 0)

/** Asks once for the alarm and notification permissions; onAnswer runs after the answer. */
export function askPermission(onAnswer) {
  if (isAllowed()) return
  requestPermission({
    permissions: PERMISSIONS,
    callback() {
      syncAlarms()
      if (onAnswer) onAnswer()
    },
  })
}

/** 'ok' | 'none' (no bills) | 'denied' | 'failed' (the watch refused some alarms) */
function alarmState(cfg) {
  if (!cfg.bills.length) return 'none'
  if (!isAllowed()) return 'denied'
  return loadAlarms().failed ? 'failed' : 'ok'
}

/**
 * Makes the watch's alarms match the plan. Only the differences are changed, so the
 * service stays well inside its 600 ms when it plans the next reminder.
 */
export function syncAlarms(now = Date.now()) {
  const cfg = loadCfg()
  if (!isAllowed()) return
  const plan = planAlarms(cfg.bills, now)
  const existing = getAllAlarms()
  const saved = loadAlarms().list.filter((a) => existing.indexOf(a.id) >= 0)
  const keep = saved.filter((a) => plan.indexOf(a.t) >= 0)
  const kept = keep.map((a) => a.id)
  existing.forEach((id) => { if (kept.indexOf(id) < 0) cancel(id) })
  let failed = 0
  const list = keep.slice()
  plan.forEach((t) => {
    if (keep.some((a) => a.t === t)) return
    // Id 0 means the watch did not create it.
    const id = set({ url: SERVICE, time: t, param: `r:${t}`, repeat_type: REPEAT_ONCE, store: true })
    if (id) list.push({ t, id })
    else failed++
  })
  storage().setItem(ALARMS, JSON.stringify({ list, failed }))
}
