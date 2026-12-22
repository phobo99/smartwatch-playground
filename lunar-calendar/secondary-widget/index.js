import { push } from '@zos/router'
import { createCanvas } from '../utils/draw.js'
import { homeData } from '../utils/home-data.js'
import { loadExtra, loadMine, todayJd } from '../utils/store.js'
import { buildWidget } from '../utils/view.js'

let canvas

function refresh() {
  if (canvas) canvas(buildWidget(homeData(todayJd(), loadMine(), loadExtra())))
}

SecondaryWidget({
  build() {
    canvas = createCanvas((action) => push({ url: `page/${action.page}` }))
    refresh()
  },
  // Timers are suspended while the widget is off screen, so catch up here.
  onResume: refresh,
})
