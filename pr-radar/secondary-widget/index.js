import { push } from '@zos/router'
import { LocalStorage } from '@zos/storage'
import { createCanvas } from '../utils/draw.js'
import { readCache, readSettings } from '../utils/model.js'
import { buildWidget } from '../utils/view.js'

// Widgets cannot rely on live Bluetooth data, so this shows what the page saved
// last. The button opens the page, which refreshes.
let canvas

function refresh() {
  if (!canvas) return
  // An instance keeps its data in memory, so a new one is needed to see what the page wrote.
  const store = new LocalStorage()
  canvas(buildWidget({ settings: readSettings(store), ...readCache(store) }, Date.now()))
}

SecondaryWidget({
  build() {
    canvas = createCanvas(() => push({ url: 'page/index' }))
    refresh()
  },
  onResume: refresh,
})
