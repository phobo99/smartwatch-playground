// The entries of one day, newest first. params: 'YYYY-MM-DD' (today by default).
import { setStatusBarVisible } from '@zos/ui'
import { createCanvas } from '../utils/draw.js'
import { KEEP_MONTHS, monthKey } from '../utils/money.js'
import { deleteEntry, loadMonth } from '../utils/store.js'
import { buildList } from '../utils/view.js'

let date

Page({
  onInit(params) {
    const now = new Date()
    const [y, m, d] = `${params || ''}`.split('-').map(Number)
    date = y && m && d ? new Date(y, m - 1, d) : new Date(now.getFullYear(), now.getMonth(), now.getDate())
  },
  build() {
    setStatusBarVisible(false)
    let armed = -1
    const canvas = createCanvas((action) => {
      if (action.arm !== undefined) armed = action.arm
      else {
        armed = -1
        if (action.remove !== undefined) {
          const entries = dayEntries()
          deleteEntry(monthKey(date), entries[entries.length - 1 - action.remove])
        }
        if (action.day) date = new Date(date.getFullYear(), date.getMonth(), date.getDate() + action.day)
      }
      draw()
    })
    const dayEntries = () => loadMonth(monthKey(date)).filter((e) => e[0] === date.getDate())
    function draw() {
      const now = new Date()
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      const first = new Date(now.getFullYear(), now.getMonth() - KEEP_MONTHS + 1, 1)
      canvas(buildList(date, dayEntries(), now.getTime(), armed, date > first, date < today))
    }
    draw()
  },
})
