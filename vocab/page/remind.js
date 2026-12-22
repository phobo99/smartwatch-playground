import { setStatusBarVisible } from '@zos/ui'
import { createCanvas } from '../utils/draw.js'
import { stepRemind } from '../utils/srs.js'
import { act, armReminder, load, switchReminder } from '../utils/store.js'
import { buildRemind } from '../utils/view.js'

Page({
  build() {
    setStatusBarVisible(false)
    const canvas = createCanvas((action) => {
      if (action.remind !== undefined) switchReminder(action.remind, (s) => canvas(buildRemind(s)))
      else canvas(buildRemind(act((s, now) => armReminder(stepRemind(s, action.step.key, action.step.by), now))))
    })
    canvas(buildRemind(load()))
  },
})
