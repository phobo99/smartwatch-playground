// The live "today" screen: the main page and the swipe widget.
import { push } from '@zos/router'
import { createCanvas } from './draw.js'
import { dayKey, tap } from './habits.js'
import { act, load } from './store.js'

// build(state, now) returns the draw operations. Returns { reload, stop }.
export function createTodayScreen(build) {
  let shownDay = ''
  const canvas = createCanvas((action) => {
    if (action.open) push({ url: action.open, params: action.params })
    else if (action.tap) draw(act(tap, action.tap))
  })
  function draw(state) {
    const now = Date.now()
    shownDay = dayKey(now)
    canvas(build(state, now))
  }
  draw(load())
  // A new day empties the tiles, also while the screen stays on.
  const timer = setInterval(() => { if (dayKey(Date.now()) !== shownDay) draw(load()) }, 30000)
  return {
    reload: () => draw(load()),
    stop: () => clearInterval(timer),
  }
}
