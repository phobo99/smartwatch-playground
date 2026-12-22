import { setStatusBarVisible } from '@zos/ui'
import { back } from '@zos/router'
import { removeItem } from '../utils/countdown.js'
import { createCanvas } from '../utils/draw.js'
import { load, update } from '../utils/store.js'
import { buildDetail } from '../utils/view.js'

let id
let timer
let confirm = false

Page({
  onInit(params) {
    id = Number(params)
  },
  build() {
    setStatusBarVisible(false)
    confirm = false
    const canvas = createCanvas((action) => {
      if (action.confirm) {
        confirm = true
        draw()
      } else if (action.remove) {
        update((s) => ({ ...s, countdowns: removeItem(s.countdowns, action.remove) }))
        back()
      }
    })
    const state = load()
    const draw = () => canvas(buildDetail(state, id, Date.now(), confirm))
    draw()
    timer = setInterval(draw, 500)
  },
  onDestroy() {
    clearInterval(timer)
  },
})
