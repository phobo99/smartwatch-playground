import { createPetScreen } from '../utils/pet-screen.js'
import { buildPet } from '../utils/view.js'

let screen

SecondaryWidget({
  build() {
    screen = createPetScreen((state, now, frame) => buildPet(state, now, frame, true))
  },
  // Timers stop while off screen, and the page may have changed the pet.
  onResume() {
    if (screen) screen.reload()
  },
  onDestroy() {
    if (screen) screen.stop()
  },
})
