// A live screen with the timer on it: the main page and the swipe widget.
import { push } from '@zos/router'
import { createCanvas } from './draw.js'
import { extend, pause, resume, skip, start, stop } from './pomodoro.js'
import { act, askPermissions, open, tick } from './store.js'

const ACTIONS = { start, pause, resume, extend, skip, stop }

// build(state, now) returns the draw operations. Returns { reload, stop }.
export function createTimerScreen(build, onChange = () => {}) {
  let shown
  let shownKey
  const canvas = createCanvas((action) => {
    if (action.open) push({ url: action.open, params: action.params })
    else draw(act(ACTIONS[action.timer], undefined, shown))
  })

  function draw(state) {
    const now = Date.now()
    // Every second while running, else every minute so the day can change.
    const key = state.status === 'running' ? Math.ceil((state.end - now) / 1000) : Math.floor(now / 60000)
    if (state === shown && key === shownKey) return
    if (!shown || state.status !== shown.status) onChange(state)
    shown = state
    shownKey = key
    canvas(build(state, now))
  }

  draw(open())
  const timer = setInterval(() => draw(tick()), 500)
  askPermissions(() => draw(open()))
  return {
    reload: () => draw(open()),
    stop: () => clearInterval(timer),
  }
}
