import { createScreen } from '../utils/screen.js'
import { buildHome } from '../utils/view.js'

let screen

SecondaryWidget({
  build() {
    screen = createScreen((data) => buildHome(data, true))
  },
  // Timers stop while off screen, and the app may have saved something since.
  onResume() {
    if (screen) screen.reload()
  },
  onDestroy() {
    if (screen) screen.stop()
  },
})
