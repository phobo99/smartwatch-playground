import { setStatusBarVisible } from '@zos/ui'
import { SCROLL_MODE_SWIPER, setScrollMode } from '@zos/page'
import { localStorage } from '@zos/storage'
import { createCanvas } from '../utils/draw.js'
import { buildDetail, CACHE_KEY, parseCache, SCREEN_H } from '../utils/view.js'

let id

Page({
  onInit(params) {
    id = params
  },
  build() {
    setStatusBarVisible(false)
    const cache = parseCache(localStorage.getItem(CACHE_KEY, ''))
    const session = cache && cache.sessions.find((s) => s.id === id)
    if (session) setScrollMode({ mode: SCROLL_MODE_SWIPER, options: { height: SCREEN_H, count: 2 } })
    createCanvas(() => {})(buildDetail(session, Date.now(), cache ? cache.at : 0))
  },
})
