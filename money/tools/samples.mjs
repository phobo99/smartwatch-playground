// One example of every screen and state, built with the real view code.
// Used by the layout test and by design/mockups.mjs for the contact sheet and the widget preview.
import { billList } from '../utils/bills.js'
import { byCategory, entryFor, MAX_AMOUNT, monthKey, shiftMonth, summarize } from '../utils/money.js'
import { buildAmount, buildBill, buildBillAdd, buildBills, buildHome, buildList, buildMain, buildMonth, SCREEN_H, SCREENS } from '../utils/view.js'

export const NOW = new Date(2026, 11, 22, 19, 40).getTime()
const K = 1000

// A repeatable month of spending: a few entries a day up to `lastDay`.
function month(ym, lastDay, scale = 1) {
  const list = []
  const [y, m] = ym.split('-').map(Number)
  for (let day = 1; day <= lastDay; day++) {
    const n = (day * 7 + m) % 4
    for (let i = 0; i < n; i++) {
      const cat = (day + i * 3 + m) % 7
      const amount = Math.round(([45, 30, 25, 220, 0, 120, 40][cat] || 300) * (1 + ((day + i) % 3) / 2) * scale) * K
      list.push(entryFor(cat, amount, new Date(y, m - 1, day, 8 + i * 4, (day * 13) % 60).getTime()))
    }
  }
  return list
}

export function data({ cfg = {}, months = null, now = NOW, alarms = 'ok' } = {}) {
  const config = { budget: 0, bills: [], last: null, pruned: '', ...cfg }
  const ym = monthKey(new Date(now))
  const all = months || Object.fromEntries(Array.from({ length: 6 }, (_, i) => {
    const key = shiftMonth(ym, -i)
    return [key, month(key, i ? 31 : new Date(now).getDate(), [1, 1.2, 0.8, 1.4, 0.9, 1.1][i])]
  }))
  return { cfg: config, ...summarize(all, config, now), bills: billList(config.bills, now), alarms }
}

const bill = (k, d, a = 0, p = '') => ({ k, d, a, p, e: null })
const BILLS = [bill(0, 25, 1250000), bill(1, 22, 180000), bill(2, 15, 245000, '2026-12'), bill(5, 5, 6500000),
  bill(4, 20, 0), bill(3, 28, 120000), bill(6, 10, 850000, '2026-12'), bill(7, 1, 12500000)]

const split = (ops, count) => Array.from({ length: count }, (_, i) =>
  ops.filter((op) => Math.floor(op.y / SCREEN_H) === i).map((op) => ({ ...op, y: op.y - i * SCREEN_H })))

export function samples() {
  const ym = monthKey(new Date(NOW))
  const today = new Date(2026, 11, 22)
  const normal = data({ cfg: { budget: 8000000, bills: BILLS.slice(0, 4) } })
  const last = normal.today.list[0]
  const withUndo = data({ cfg: { budget: 8000000, bills: BILLS.slice(0, 4), last: { m: ym, e: last } } })
  const empty = data({ months: {} })
  // Extremes: biggest amounts everywhere, budget blown, every bill.
  const hugeMonth = Array.from({ length: 22 }, (_, i) => entryFor(i % 7, 98765000, new Date(2026, 11, i + 1, 12).getTime()))
  const huge = data({
    cfg: { budget: 5000000, bills: BILLS, last: { m: ym, e: hugeMonth[21] } },
    months: { [ym]: hugeMonth, [shiftMonth(ym, -1)]: hugeMonth, [shiftMonth(ym, -4)]: hugeMonth },
  })
  const denied = data({ cfg: { bills: BILLS.slice(0, 5) }, alarms: 'denied' })
  const main = split(buildMain(withUndo), SCREENS)
  const mainNoUndo = split(buildMain(normal), SCREENS)
  const mainEmpty = split(buildMain(empty), SCREENS)
  const mainHuge = split(buildMain(huge), SCREENS)
  const status = (b) => huge.bills.find((s) => s.bill.k === b)
  const old = shiftMonth(ym, -12)
  const nov = normal.cfg && month(shiftMonth(ym, -1), 30)
  return {
    'home': main[0],
    'home no undo': mainNoUndo[0],
    'home empty': mainEmpty[0],
    'home extremes': mainHuge[0],
    'today': main[1],
    'today empty': mainEmpty[1],
    'today extremes': mainHuge[1],
    'week': main[2],
    'week empty': mainEmpty[2],
    'week extremes': mainHuge[2],
    'month': main[3],
    'month extremes': mainHuge[3],
    'budget': main[4],
    'budget off': mainEmpty[4],
    'budget over': mainHuge[4],
    'trend': main[5],
    'trend empty': mainEmpty[5],
    'trend extremes': mainHuge[5],
    'bills': main[6],
    'bills empty': mainEmpty[6],
    'bills denied': split(buildMain(denied), SCREENS)[6],
    'bills extremes': mainHuge[6],
    'month page': buildMonth(shiftMonth(ym, -1), nov, byCategory(nov), old, ym),
    'month page oldest': buildMonth(old, [], byCategory([]), old, ym),
    'amount log': buildAmount({ kind: 'c', index: 1 }, 0),
    'amount log 45k': buildAmount({ kind: 'c', index: 0 }, 45000),
    'amount max': buildAmount({ kind: 'c', index: 3 }, MAX_AMOUNT),
    'amount bill': buildAmount({ kind: 'b', index: 4 }, 0),
    'amount budget': buildAmount({ kind: 'g', index: 0 }, 8000000),
    'list': buildList(today, normal.today.list.slice().reverse(), NOW, -1, true, false),
    'list armed': buildList(today, normal.today.list.slice().reverse(), NOW, 1, true, false),
    'list long': buildList(new Date(2026, 11, 20), hugeMonth.slice(0, 9), NOW, -1, true, true),
    'list empty': buildList(new Date(2026, 11, 21), [], NOW, -1, true, true),
    'bills page': buildBills(huge),
    'bills page denied': buildBills(denied),
    'bills page empty': buildBills(empty),
    'bill add': buildBillAdd(normal),
    'bill add full': buildBillAdd(huge),
    'bill': buildBill(status(0), false),
    'bill paid': buildBill(status(6), false),
    'bill overdue': buildBill(status(7), false),
    'bill delete': buildBill(status(4), true),
    'bill gone': buildBill(null, false),
    'widget': buildHome(normal, true),
    'widget empty': buildHome(empty, true),
    'widget extremes': buildHome(huge, true),
  }
}
