import { setStatusBarVisible } from '@zos/ui'
import { setWakeUpRelaunch } from '@zos/display'
import { SCROLL_ANIMATION_NONE, SCROLL_MODE_SWIPER, setScrollMode, swipeToIndex } from '@zos/page'
import { createTimerScreen } from '../utils/timer-screen.js'
import { buildMain, SCREEN_H, SCREENS } from '../utils/view.js'

let screen

Page({
  build() {
    setStatusBarVisible(false) // it would cover the header on square screens
    // Opening another page may rebuild this one: come back to the same screen.
    const { globalData } = getApp()._options
    setScrollMode({
      mode: SCROLL_MODE_SWIPER,
      options: {
        height: SCREEN_H,
        count: SCREENS,
        modeParams: { crown_enable: true, on_page: (index) => { globalData.screen = index } },
      },
    })
    screen = createTimerScreen(buildMain, (state) => {
      // Come back to the timer after the screen turns off, but only while it runs.
      setWakeUpRelaunch({ relaunch: state.status === 'running' })
    })
    if (globalData.screen) swipeToIndex({ index: globalData.screen, animation: SCROLL_ANIMATION_NONE })
  },
  onResume() {
    if (screen) screen.reload()
  },
  onDestroy() {
    if (screen) screen.stop()
  },
})
