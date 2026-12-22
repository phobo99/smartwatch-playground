import { setStatusBarVisible } from '@zos/ui'
import { push } from '@zos/router'
import { createCanvas } from '../utils/draw.js'
import { loadMine, loadPrep } from '../utils/store.js'
import { buildPrep } from '../utils/view.js'

Page({
  build() {
    setStatusBarVisible(false)
    createCanvas(({ list }) => push({ url: 'page/items', params: list }))(buildPrep(loadPrep(), loadMine()))
  },
})
