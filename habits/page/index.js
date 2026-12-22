import { setStatusBarVisible } from '@zos/ui'
import { SCROLL_ANIMATION_NONE, SCROLL_MODE_SWIPER, setScrollMode, swipeToIndex } from '@zos/page'
import { loadPlan, syncAlarms } from '../utils/store.js'
import { createTodayScreen } from '../utils/today-screen.js'
import { buildMain, MAIN_SCREENS, SCREEN_H } from '../utils/view.js'

let screen

Page({
  build() {
    setStatusBarVisible(false)
    // Opening another page may rebuild this one: come back to the same screen.
    const { globalData } = getApp()._options
    setScrollMode({
      mode: SCROLL_MODE_SWIPER,
      options: {
        height: SCREEN_H,
        count: MAIN_SCREENS,
        modeParams: { crown_enable: true, on_page: (index) => { globalData.screen = index } },
      },
    })
    syncAlarms(false) // repairs a lost reminder chain; cheap when nothing changed
    screen = createTodayScreen((state, now) => buildMain(state, now, loadPlan()))
    if (globalData.screen) swipeToIndex({ index: globalData.screen, animation: SCROLL_ANIMATION_NONE })
  },
  onResume() {
    if (screen) screen.reload()
  },
  onDestroy() {
    if (screen) screen.stop()
  },
})
