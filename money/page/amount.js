// Amount entry. params: 'c:<category>' logs a spending, 'b:<bill kind>' sets a bill's amount, 'g' the budget.
import { setStatusBarVisible } from '@zos/ui'
import { back } from '@zos/router'
import { createCanvas } from '../utils/draw.js'
import { addChip, stepAmount } from '../utils/money.js'
import { addEntry, loadCfg, setBudget, updateBill } from '../utils/store.js'
import { buildAmount } from '../utils/view.js'

let mode

function parseMode(params) {
  const [kind, index] = `${params || ''}`.split(':')
  if (kind === 'g') return { kind, index: 0 }
  const i = Number(index)
  if (kind === 'b' && i >= 0 && i < 8) return { kind, index: i }
  return { kind: 'c', index: i >= 0 && i < 7 ? i : 6 }
}

function startAmount() {
  const cfg = loadCfg()
  if (mode.kind === 'g') return cfg.budget
  if (mode.kind === 'b') return (cfg.bills.find((b) => b.k === mode.index) || { a: 0 }).a
  return 0
}

function save(amount) {
  if (mode.kind === 'c') addEntry(mode.index, amount)
  else if (mode.kind === 'g') setBudget(amount)
  else updateBill(mode.index, { a: amount })
  back()
}

Page({
  onInit(params) {
    mode = parseMode(params)
  },
  build() {
    setStatusBarVisible(false)
    let amount = startAmount()
    const canvas = createCanvas((action) => {
      if (action.save) return save(amount)
      if (action.add) amount = addChip(amount, action.add)
      if (action.by) amount = stepAmount(amount, action.by)
      if (action.clear) amount = 0
      canvas(buildAmount(mode, amount))
    })
    canvas(buildAmount(mode, amount))
  },
})
