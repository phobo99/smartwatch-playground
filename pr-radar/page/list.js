import { push } from '@zos/router'
import { localStorage } from '@zos/storage'
import { setStatusBarVisible } from '@zos/ui'
import { createCanvas } from '../utils/draw.js'
import { readCache, readSettings } from '../utils/model.js'
import { buildList } from '../utils/view.js'

let name

Page({
  onInit(params) {
    name = params
  },
  build() {
    setStatusBarVisible(false)
    const canvas = createCanvas(({ open }) => push({ url: 'page/detail', params: JSON.stringify(open) }))
    canvas(buildList(name, { settings: readSettings(localStorage), ...readCache(localStorage) }, Date.now()))
  },
})
