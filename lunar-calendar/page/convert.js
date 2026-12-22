import { setStatusBarVisible } from '@zos/ui'
import { push } from '@zos/router'
import { dayInfo } from '../utils/calendar.js'
import { fromDay, step, toDay } from '../utils/convert.js'
import { createCanvas } from '../utils/draw.js'
import { session, todayJd } from '../utils/store.js'
import { buildConvert } from '../utils/view.js'

Page({
  build() {
    setStatusBarVisible(false)
    let value = session().convert || fromDay(todayJd(), false)
    session().convert = null // only kept while a day page is open
    const canvas = createCanvas((action) => {
      if (action.day) {
        session().convert = value
        push({ url: 'page/day', params: `${action.day}` })
        return
      }
      // Turning the converter around keeps the same day.
      value = action.flip ? fromDay(toDay(value), !value.fromLunar) : step(value, action.field, action.by)
      draw()
    })
    const draw = () => canvas(buildConvert(value, dayInfo(toDay(value))))
    draw()
  },
})
