import { createTodayScreen } from '../utils/screen.js'
import { buildToday } from '../utils/view.js'

let screen

SecondaryWidget({
  build() {
    screen = createTodayScreen((state, plan, now) => buildToday(state, plan, now, true))
  },
  // Timers are suspended while off screen, and the app may have changed the state.
  onResume() {
    if (screen) screen.reload()
  },
  onDestroy() {
    if (screen) screen.stop()
  },
})
