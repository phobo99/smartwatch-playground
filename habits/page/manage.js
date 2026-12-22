import { setStatusBarVisible } from '@zos/ui'
import { SCROLL_MODE_FREE, setScrollMode } from '@zos/page'
import { createCanvas } from '../utils/draw.js'
import { toggleHabit } from '../utils/habits.js'
import { act, load } from '../utils/store.js'
import { buildManage } from '../utils/view.js'

Page({
  build() {
    setStatusBarVisible(false)
    setScrollMode({ mode: SCROLL_MODE_FREE })
    const canvas = createCanvas(({ toggle }) => canvas(buildManage(act(toggleHabit, toggle))))
    canvas(buildManage(load()))
  },
})
