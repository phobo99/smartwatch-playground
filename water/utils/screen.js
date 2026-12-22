// A live "today" screen: the main page and the swipe widget.
import { push } from '@zos/router'
import { createCanvas } from './draw.js'
import { act, askPermission, loadPlan, open } from './store.js'
import { addGlass, undo } from './water.js'

// build(state, plan, now) returns the draw operations. Returns { reload, stop }.
export function createTodayScreen(build) {
  let state
  const canvas = createCanvas((action) => {
    if (action.open) push({ url: action.open, params: action.params })
    else {
      state = act(action.undo ? undo : addGlass)
      draw()
    }
  })

  const draw = () => canvas(build(state, loadPlan(), Date.now()))
  const reload = () => {
    state = open()
    draw()
  }

  reload()
  // Only so the day and the next reminder roll over while it stays on screen.
  const timer = setInterval(draw, 30000)
  askPermission(reload)
  return { reload, stop: () => clearInterval(timer) }
}
