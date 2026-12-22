import { setStatusBarVisible } from '@zos/ui'
import { createCanvas } from '../utils/draw.js'
import { loadToday, openPage } from '../utils/live.js'
import { dayKey } from '../utils/quiz.js'
import { buildMenu } from '../utils/view.js'

let canvas

const draw = () => {
  const now = Date.now()
  canvas(buildMenu(loadToday(now), now, dayKey(now)))
}

Page({
  build() {
    setStatusBarVisible(false)
    canvas = createCanvas(openPage)
    draw()
  },
  // Other pages may have changed the countdowns, the dish or the quiz.
  onResume() {
    if (canvas) draw()
  },
})
