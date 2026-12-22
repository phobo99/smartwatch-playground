import { setStatusBarVisible } from '@zos/ui'
import { back } from '@zos/router'
import { createCanvas } from '../utils/draw.js'
import { setLabel } from '../utils/pomodoro.js'
import { act, load } from '../utils/store.js'
import { buildLabels } from '../utils/view.js'

Page({
  build() {
    setStatusBarVisible(false)
    createCanvas(({ label }) => {
      act(setLabel, label)
      back()
    })(buildLabels(load()))
  },
})
