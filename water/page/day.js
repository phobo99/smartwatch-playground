import { setStatusBarVisible } from '@zos/ui'
import { createCanvas } from '../utils/draw.js'
import { load } from '../utils/store.js'
import { dayKey } from '../utils/water.js'
import { buildDay } from '../utils/view.js'

let day

Page({
  onInit(params) {
    day = params
  },
  build() {
    setStatusBarVisible(false)
    const state = load()
    const canvas = createCanvas((action) => canvas(buildDay(state, action.day, Date.now())))
    canvas(buildDay(state, /^\d{4}-\d\d-\d\d$/.test(day) ? day : dayKey(Date.now()), Date.now()))
  },
})
