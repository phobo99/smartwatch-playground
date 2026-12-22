import { push } from '@zos/router'
import { localStorage } from '@zos/storage'
import { createCanvas } from '../utils/draw.js'
import { buildWidget, CACHE_KEY, parseCache } from '../utils/view.js'

// Widgets cannot rely on live Bluetooth data, so this shows what the app saved last.
// The meeting countdown ticks on the watch clock while the widget is on screen.
let canvas
let timer

function refresh() {
  if (canvas) canvas(buildWidget(parseCache(localStorage.getItem(CACHE_KEY, '')), Date.now()))
}

SecondaryWidget({
  build() {
    canvas = createCanvas(() => push({ url: 'page/index' }))
    refresh()
    timer = setInterval(refresh, 20000)
  },
  // Timers stop while off screen, and the app may have saved newer data.
  onResume: refresh,
  onDestroy() {
    clearInterval(timer)
  },
})
