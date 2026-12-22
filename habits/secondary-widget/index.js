import { createTodayScreen } from '../utils/today-screen.js'
import { buildToday } from '../utils/view.js'

let screen

SecondaryWidget({
  build() {
    screen = createTodayScreen((state, now) => buildToday(state, now, true))
  },
  // Timers stop while off screen, and the app may have changed the state.
  onResume() {
    if (screen) screen.reload()
  },
  onDestroy() {
    if (screen) screen.stop()
  },
})
