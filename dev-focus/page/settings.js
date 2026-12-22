import { setStatusBarVisible } from '@zos/ui'
import { notify } from '@zos/notification'
import { SCROLL_MODE_SWIPER, setScrollMode } from '@zos/page'
import { createCanvas } from '../utils/draw.js'
import { EYE_MESSAGE, setConfig, stepConfig, toggleArea } from '../utils/pomodoro.js'
import { act, load } from '../utils/store.js'
import { buildSettings, SCREEN_H, TIME_SCREENS, VIBRATIONS } from '../utils/view.js'

let kind

Page({
  onInit(params) {
    kind = params
  },
  build() {
    setStatusBarVisible(false)
    if (kind === 'time') {
      setScrollMode({ mode: SCROLL_MODE_SWIPER, options: { height: SCREEN_H, count: TIME_SCREENS } })
    }
    const canvas = createCanvas((action) => {
      if (action.test === 'eye') {
        notify({ ...EYE_MESSAGE, actions: [] })
        return
      }
      if (action.test) {
        const { vibrate } = load().cfg
        notify({ title: 'Thử rung', content: `Kiểu: ${VIBRATIONS[vibrate]}`, actions: [], vibrate })
        return
      }
      const state = action.step ? act(stepConfig, action.step)
        : action.area !== undefined ? act(toggleArea, action.area) : act(setConfig, action.set)
      canvas(buildSettings(kind, state))
    })
    canvas(buildSettings(kind, load()))
  },
})
