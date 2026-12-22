import { push } from '@zos/router'
import { localStorage } from '@zos/storage'
import { createCanvas } from '../utils/draw.js'
import { buildWidget, CACHE_KEY, parseCache } from '../utils/view.js'

// Widgets cannot rely on live Bluetooth data, so this shows what the page saved
// last. A tap opens the page, which refreshes.
let canvas

function refresh() {
  if (canvas) canvas(buildWidget(parseCache(localStorage.getItem(CACHE_KEY, '')), Date.now()))
}

SecondaryWidget({
  build() {
    canvas = createCanvas(() => push({ url: 'page/index' }))
    refresh()
  },
  onResume: refresh,
})
