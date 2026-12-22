import { setStatusBarVisible } from '@zos/ui'
import { SCROLL_MODE_FREE, setScrollMode } from '@zos/page'
import { localStorage } from '@zos/storage'
import { createCanvas } from '../utils/draw.js'
import { nextValue, parseSettings, SETTINGS_KEY } from '../utils/settings.js'
import { buildSettings } from '../utils/view.js'

Page({
  build() {
    setStatusBarVisible(false)
    setScrollMode({ mode: SCROLL_MODE_FREE })
    let settings = parseSettings(localStorage.getItem(SETTINGS_KEY, ''))
    const canvas = createCanvas(({ change }) => {
      settings = nextValue(settings, change)
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
      canvas(buildSettings(settings))
    })
    canvas(buildSettings(settings))
  },
})
