import { setStatusBarVisible } from '@zos/ui'
import { createCanvas } from '../utils/draw.js'
import { animate, openPage, watchShake } from '../utils/live.js'
import { pickDish } from '../utils/random.js'
import { load, update } from '../utils/store.js'
import { buildLunch } from '../utils/view.js'

let shake
let stopRoll = () => {}
let canvas
let shown

function roll() {
  if (shown.rolling) return
  const s = load()
  stopRoll = animate(
    () => pickDish(s.off, s.dish, Math.random),
    (dish, rolling) => { shown = { dish, rolling }; draw() },
    (dish) => update((state) => ({ ...state, dish })),
  )
}

const draw = () => canvas(buildLunch(load(), { ...shown, shake: !!shake }))

Page({
  build() {
    setStatusBarVisible(false)
    shown = { rolling: false }
    canvas = createCanvas((action) => (action.roll ? roll() : openPage(action)))
    shake = watchShake(roll)
    draw()
  },
  onResume() {
    if (canvas && !shown.rolling) draw()
  },
  onDestroy() {
    stopRoll()
    if (shake) shake.stop()
    shake = null
  },
})
