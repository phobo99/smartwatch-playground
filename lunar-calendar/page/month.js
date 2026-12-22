import { setStatusBarVisible } from '@zos/ui'
import { scrollTo } from '@zos/page'
import { push } from '@zos/router'
import { canChiYear, fromJulianDay, MAX_YEAR, MIN_YEAR, shiftMonth } from '../utils/calendar.js'
import { createCanvas } from '../utils/draw.js'
import { monthGrid } from '../utils/events.js'
import { loadMine, session, todayJd } from '../utils/store.js'
import { buildMonth } from '../utils/view.js'

Page({
  build() {
    setStatusBarVisible(false)
    const today = todayJd()
    const mine = loadMine()
    const current = () => {
      const { month, year } = fromJulianDay(today)
      return { month, year }
    }
    let shown = session().month || current()
    const canvas = createCanvas((action) => {
      if (action.day) {
        session().month = shown
        push({ url: 'page/day', params: `${action.day}` })
        return
      }
      const next = action.today ? current() : shiftMonth(shown, action.step)
      if (next.year < MIN_YEAR || next.year > MAX_YEAR) return
      shown = next
      draw()
      scrollTo({ y: 0 })
    })
    const draw = () => canvas(buildMonth({
      ...shown, today, grid: monthGrid(shown.month, shown.year, mine), yearName: canChiYear(shown.year),
    }))
    session().month = null // only kept while a day page is open
    draw()
  },
})
