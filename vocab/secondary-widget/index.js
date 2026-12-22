import { storedCard } from '../utils/card-text.js'
import { createStudy } from '../utils/study.js'
import { buildStudy } from '../utils/view.js'

let screen

SecondaryWidget({
  build() {
    screen = createStudy((state, now, shown) => buildStudy(state, now, shown, true), undefined, storedCard)
  },
  // The page may have answered cards since.
  onResume() {
    if (screen) screen.reload()
  },
})
