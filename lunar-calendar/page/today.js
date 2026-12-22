import { setStatusBarVisible } from '@zos/ui'
import {
  getSwiperIndex, SCROLL_ANIMATION_NONE, SCROLL_MODE_SWIPER, setScrollMode, swipeToIndex,
} from '@zos/page'
import { push } from '@zos/router'
import { Time } from '@zos/sensor'
import { syncAlarms } from '../utils/alarms.js'
import { createCanvas } from '../utils/draw.js'
import { homeData } from '../utils/home-data.js'
import { anyOn } from '../utils/reminders.js'
import {
  currentHour, loadExtra, loadMine, loadPlan, loadSettings, session, todayJd,
} from '../utils/store.js'
import { buildHome, HOME_SCREENS, SCREEN_H } from '../utils/view.js'

Page({
  build() {
    setStatusBarVisible(false)
    setScrollMode({ mode: SCROLL_MODE_SWIPER, options: { height: SCREEN_H, count: HOME_SCREENS } })
    const canvas = createCanvas((action) => {
      session().screen = getSwiperIndex() - 1 // it counts from 1, swipeToIndex from 0
      if (action.day) push({ url: 'page/day', params: `${action.day}` })
      else push({ url: `page/${action.page}` })
    })

    let data
    const draw = () => {
      const today = todayJd()
      if (!data || data.info.jd !== today) data = homeData(today, loadMine(), loadExtra())
      canvas(buildHome({ ...data, reminders: anyOn(loadSettings()) ? loadPlan() : null }, currentHour()))
    }
    draw()
    if (session().screen > 0) swipeToIndex({ index: session().screen, animation: SCROLL_ANIMATION_NONE })
    syncAlarms()
    draw()
    // Catches midnight and moves the highlighted hour.
    new Time().onPerMinute(draw)
  },
})
