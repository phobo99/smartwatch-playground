import { setStatusBarVisible } from '@zos/ui'
import { push } from '@zos/router'
import { dayInfo, MAX_YEAR, MIN_YEAR } from '../utils/calendar.js'
import { createCanvas } from '../utils/draw.js'
import { eventsOn } from '../utils/events.js'
import { loadMine, loadPrep, loadTicks, saveTicks, session, todayJd } from '../utils/store.js'
import { toggleTick } from '../utils/prep.js'
import { checklistsOn } from '../utils/todo.js'
import { buildDay } from '../utils/view.js'

let first

Page({
  onInit(params) {
    first = Number(params)
  },
  build() {
    setStatusBarVisible(false)
    const today = todayJd()
    const mine = loadMine()
    const prep = loadPrep()
    let ticks = loadTicks()
    // Coming back from "add event" shows the day it was opened from.
    let info = dayInfo(session().day || first || today)
    session().day = null
    const canvas = createCanvas((action) => {
      if (action.tick) {
        ticks = toggleTick(ticks, action.tick, action.item, today)
        saveTicks(ticks)
        draw()
        return
      }
      if (action.add) {
        session().day = info.jd
        push({ url: 'page/edit', params: `new:${info.lunar.day}:${info.lunar.month}` })
        return
      }
      const next = dayInfo(info.jd + action.step)
      if (next.solar.year < MIN_YEAR || next.solar.year > MAX_YEAR) return
      info = next
      draw()
    })
    // Past days have nothing left to prepare.
    const lists = () => (info.jd < today ? [] : checklistsOn(info.jd, info.lunar, mine, prep))
    const draw = () => canvas(buildDay(info, eventsOn(info.jd, info.solar, info.lunar, mine), today, lists(), ticks))
    draw()
  },
})
