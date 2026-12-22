import { createCanvas } from '../utils/draw.js'
import { loadToday, openPage } from '../utils/today.js'
import { dayKey } from '../utils/quiz.js'
import { buildWidget } from '../utils/view.js'

let canvas
let timer

function draw() {
  const now = Date.now()
  canvas(buildWidget(loadToday(now), now, dayKey(now)))
}

SecondaryWidget({
  build() {
    canvas = createCanvas(openPage)
    draw()
    timer = setInterval(draw, 30000)
  },
  // Timers stop off screen, and a page may have changed the state.
  onResume() {
    if (canvas) draw()
  },
  onDestroy() {
    clearInterval(timer)
  },
})
