import { setStatusBarVisible } from '@zos/ui'
import { back, push } from '@zos/router'
import { SCROLL_MODE_FREE, setScrollMode } from '@zos/page'
import { addItem } from '../utils/countdown.js'
import { createCanvas } from '../utils/draw.js'
import { load, update } from '../utils/store.js'
import { buildAddNames } from '../utils/view.js'

let count = 0

// Step 1: a holiday is added at once; a name opens the date page.
Page({
  build() {
    setStatusBarVisible(false)
    setScrollMode({ mode: SCROLL_MODE_FREE })
    const s = load()
    count = s.countdowns.length
    const canvas = createCanvas((action) => {
      if (action.name) return push({ url: 'page/date', params: action.name })
      update((state) => ({ ...state, countdowns: addItem(state.countdowns, { kind: action.holiday }) }))
      back()
    })
    canvas(buildAddNames(s))
  },
  // Back from the date page after saving: this step is done too.
  onResume() {
    if (load().countdowns.length > count) back()
  },
})
