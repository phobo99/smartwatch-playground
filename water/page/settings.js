import { setStatusBarVisible } from '@zos/ui'
import { createCanvas } from '../utils/draw.js'
import { setConfig, stepConfig } from '../utils/water.js'
import { act, askPermission, load, loadPlan } from '../utils/store.js'
import { buildSettings } from '../utils/view.js'

let kind

Page({
  onInit(params) {
    kind = params
  },
  build() {
    setStatusBarVisible(false)
    let state = load()
    const canvas = createCanvas((action) => {
      if (!action.ask) state = action.step ? act(stepConfig, action.step) : act(setConfig, action.set)
      // Turning reminders on asks for the permission they need.
      askPermission(draw)
      draw()
    })
    const draw = () => canvas(buildSettings(kind, state, loadPlan(), Date.now()))
    draw()
  },
})
