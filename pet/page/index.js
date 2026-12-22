import { setStatusBarVisible } from '@zos/ui'
import { SCROLL_MODE_SWIPER, setScrollMode } from '@zos/page'
import { createPetScreen } from '../utils/pet-screen.js'
import { buildMain, SCREEN_H, SCREENS } from '../utils/view.js'

let screen

Page({
  build() {
    setStatusBarVisible(false) // it would cover the header on square screens
    setScrollMode({
      mode: SCROLL_MODE_SWIPER,
      options: { height: SCREEN_H, count: SCREENS, modeParams: { crown_enable: true } },
    })
    screen = createPetScreen(buildMain)
  },
  onResume() {
    if (screen) screen.reload()
  },
  onDestroy() {
    if (screen) screen.stop()
  },
})
