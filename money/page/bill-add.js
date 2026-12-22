import { setStatusBarVisible } from '@zos/ui'
import { replace } from '@zos/router'
import { createCanvas } from '../utils/draw.js'
import { addBill, askPermission, load } from '../utils/store.js'
import { buildBillAdd } from '../utils/view.js'

Page({
  build() {
    setStatusBarVisible(false)
    createCanvas(({ add }) => {
      addBill(add)
      askPermission()
      replace({ url: 'page/bill', params: `${add}` })
    })(buildBillAdd(load()))
  },
})
