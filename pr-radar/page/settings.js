import { localStorage } from '@zos/storage'
import { setStatusBarVisible } from '@zos/ui'
import { createCanvas } from '../utils/draw.js'
import { changeSetting, readSettings, saveSettings } from '../utils/model.js'
import { buildSettings } from '../utils/view.js'

Page({
  build() {
    setStatusBarVisible(false)
    let settings = readSettings(localStorage)
    const canvas = createCanvas(({ change }) => {
      settings = changeSetting(settings, change)
      saveSettings(localStorage, settings)
      canvas(buildSettings(settings))
    })
    canvas(buildSettings(settings))
  },
})
