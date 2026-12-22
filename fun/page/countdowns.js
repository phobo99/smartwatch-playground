import { setStatusBarVisible } from '@zos/ui'
import { SCROLL_MODE_FREE, setScrollMode } from '@zos/page'
import { createCanvas } from '../utils/draw.js'
import { openPage } from '../utils/live.js'
import { load } from '../utils/store.js'
import { buildCountdowns } from '../utils/view.js'

let canvas
let timer

const draw = () => canvas(buildCountdowns(load(), Date.now()))

Page({
  build() {
    setStatusBarVisible(false)
    setScrollMode({ mode: SCROLL_MODE_FREE })
    canvas = createCanvas(openPage)
    draw()
    timer = setInterval(draw, 30000) // hours left
  },
  onResume() {
    if (canvas) draw()
  },
  onDestroy() {
    clearInterval(timer)
  },
})
