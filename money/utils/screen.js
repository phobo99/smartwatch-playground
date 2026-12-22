// A screen drawn from the saved data, redrawn on resume and when the day changes.
import { push } from '@zos/router'
import { createCanvas } from './draw.js'
import { load } from './store.js'

// build(data) returns the draw operations; act(action, redraw) handles anything but `open`.
export function createScreen(build, act = () => {}) {
  let day
  const canvas = createCanvas((action) => {
    if (action.open) push({ url: action.open, params: action.params })
    else act(action, draw)
  })
  function draw() {
    day = new Date().getDate()
    canvas(build(load()))
  }
  draw()
  const timer = setInterval(() => { if (new Date().getDate() !== day) draw() }, 30000)
  return { reload: draw, stop: () => clearInterval(timer) }
}
