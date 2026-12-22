// One month by category, with Trước / Sau through the months that are kept. params: 'YYYY-MM'.
import { setStatusBarVisible } from '@zos/ui'
import { createCanvas } from '../utils/draw.js'
import { byCategory, KEEP_MONTHS, monthKey, shiftMonth } from '../utils/money.js'
import { loadMonth } from '../utils/store.js'
import { buildMonth } from '../utils/view.js'

let ym

Page({
  onInit(params) {
    ym = /^\d{4}-\d{2}$/.test(`${params}`) ? `${params}` : monthKey(new Date())
  },
  build() {
    setStatusBarVisible(false)
    const newest = monthKey(new Date())
    const oldest = shiftMonth(newest, 1 - KEEP_MONTHS)
    const canvas = createCanvas((action) => {
      ym = shiftMonth(ym, action.month)
      draw()
    })
    function draw() {
      const entries = loadMonth(ym)
      canvas(buildMonth(ym, entries, byCategory(entries), oldest, newest))
    }
    draw()
  },
})
