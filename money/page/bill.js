// One bill: due day, amount, paid, delete. params: the bill kind.
import { setStatusBarVisible } from '@zos/ui'
import { back } from '@zos/router'
import { createScreen } from '../utils/screen.js'
import { loadCfg, payBill, removeBill, unpayBill, updateBill } from '../utils/store.js'
import { buildBill } from '../utils/view.js'

let kind
let screen

Page({
  onInit(params) {
    kind = Number(params)
  },
  build() {
    setStatusBarVisible(false)
    let armed = false
    const find = (data) => data.bills.find((s) => s.bill.k === kind)
    screen = createScreen((data) => buildBill(find(data), armed), (action, redraw) => {
      if (action.remove && armed) {
        removeBill(kind)
        back()
        return
      }
      armed = !!action.remove
      if (action.day) {
        const bill = loadCfg().bills.find((b) => b.k === kind)
        if (bill) updateBill(kind, { d: ((bill.d - 1 + action.day + 31) % 31) + 1 })
      }
      if (action.pay) payBill(kind)
      if (action.unpay) unpayBill(kind)
      redraw()
    })
  },
  onResume() {
    if (screen) screen.reload()
  },
  onDestroy() {
    if (screen) screen.stop()
  },
})
