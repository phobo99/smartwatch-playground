import { setStatusBarVisible } from '@zos/ui'
import { SCROLL_ANIMATION_NONE, SCROLL_MODE_SWIPER, setScrollMode, swipeToIndex } from '@zos/page'
import { createScreen } from '../utils/screen.js'
import { askPermission, isAllowed, loadCfg, syncAlarms, undoLast } from '../utils/store.js'
import { buildMain, SCREEN_H, SCREENS } from '../utils/view.js'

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
        count: SCREENS,
        modeParams: { crown_enable: true, on_page: (index) => { globalData.screen = index } },
      },
    })
    screen = createScreen(buildMain, (action, redraw) => {
      if (action.undo) undoLast()
      if (action.allow) askPermission(redraw)
      redraw()
    })
    if (globalData.screen) swipeToIndex({ index: globalData.screen, animation: SCROLL_ANIMATION_NONE })
    // Repairs reminders lost to a reboot or a refused permission.
    if (loadCfg().bills.length) {
      if (isAllowed()) syncAlarms()
      else askPermission(() => screen.reload())
    }
  },
  onResume() {
    if (screen) screen.reload()
  },
  onDestroy() {
    if (screen) screen.stop()
  },
})
