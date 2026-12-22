// The study card with its own reveal state, on the page and on the swipe widget.
import { push } from '@zos/router'
import { createCanvas } from './draw.js'
import { nextCard } from './srs.js'
import { grade, load } from './store.js'

// build(state, now, shown) returns the draw operations.
// other(action) handles what is not about the card and returns true to redraw.
// cardOf(key) gives the card text: from the deck files on the page, from storage on the widget.
export function createStudy(build, other = () => false, cardOf) {
  let state
  let shown = { next: null, card: null, revealed: false }

  const canvas = createCanvas((action) => {
    if (action.reveal) {
      shown = { ...shown, revealed: true }
      draw()
    } else if (action.grade !== undefined) {
      grade(action.key, action.grade)
      reload()
    } else if (action.open) {
      push({ url: action.open === true ? 'page/index' : action.open })
    } else if (other(action)) reload()
  })

  function draw() {
    canvas(build(state, Date.now(), shown))
  }

  // Keeps the card turned over if it is still the one to answer.
  function reload() {
    state = load()
    const next = nextCard(state, Date.now())
    const same = next && shown.next && next.key === shown.next.key && next.kind === shown.next.kind
    shown = { next, card: next && cardOf(next.key), revealed: !!(same && shown.revealed) }
    draw()
  }

  reload()
  return { reload }
}
