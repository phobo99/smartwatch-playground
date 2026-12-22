import { createTimerScreen } from '../utils/timer-screen.js'
import { buildTimer } from '../utils/view.js'

let screen

SecondaryWidget({
  build() {
    screen = createTimerScreen((state, now) => buildTimer(state, now, true))
  },
  // Timers are suspended while off screen, and the page may have changed the state.
  onResume() {
    if (screen) screen.reload()
  },
  onDestroy() {
    if (screen) screen.stop()
  },
})
