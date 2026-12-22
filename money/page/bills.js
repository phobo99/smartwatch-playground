import { setStatusBarVisible } from '@zos/ui'
import { createScreen } from '../utils/screen.js'
import { askPermission } from '../utils/store.js'
import { buildBills } from '../utils/view.js'

let screen

Page({
  build() {
    setStatusBarVisible(false)
    screen = createScreen(buildBills, (action, redraw) => {
      if (action.allow) askPermission(redraw)
    })
  },
  onResume() {
    if (screen) screen.reload()
  },
  onDestroy() {
    if (screen) screen.stop()
  },
})
