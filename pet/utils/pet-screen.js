// A live screen with the pet on it: the main page and the swipe widget.
import { push } from '@zos/router'
import { createCanvas } from './draw.js'
import { feedPet, open, playPet } from './store.js'

const FRAME_MS = 700
const READ_MS = 60000 // sensors and the clock

// build(state, now, frame) returns the draw operations. Returns { reload, stop }.
export function createPetScreen(build) {
  let state
  let frame = 0
  let readAt = 0
  const canvas = createCanvas((action) => {
    if (action.open) push({ url: action.open })
    else if (action.care) {
      state = action.care === 'feed' ? feedPet() : playPet()
      draw()
    }
  })

  function draw() {
    canvas(build(state, Date.now(), frame))
  }
  function reload() {
    state = open()
    readAt = Date.now()
    draw()
  }

  reload()
  const timer = setInterval(() => {
    frame = 1 - frame
    if (Date.now() - readAt >= READ_MS) reload()
    else draw()
  }, FRAME_MS)
  return { reload, stop: () => clearInterval(timer) }
}
