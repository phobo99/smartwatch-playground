import { setStatusBarVisible } from '@zos/ui'
import { SCROLL_MODE_FREE, setScrollMode } from '@zos/page'
import { createCanvas } from '../utils/draw.js'
import { toggleDish } from '../utils/random.js'
import { load, update } from '../utils/store.js'
import { buildDishes } from '../utils/view.js'

Page({
  build() {
    setStatusBarVisible(false)
    setScrollMode({ mode: SCROLL_MODE_FREE })
    const canvas = createCanvas(({ toggle }) => {
      canvas(buildDishes(update((s) => ({ ...s, off: toggleDish(s.off, toggle) }))))
    })
    canvas(buildDishes(load()))
  },
})
