import { setStatusBarVisible } from '@zos/ui'
import { SCROLL_MODE_SWIPER, setScrollMode } from '@zos/page'
import { createCanvas } from '../utils/draw.js'
import { setBook } from '../utils/habits.js'
import { act, load } from '../utils/store.js'
import { BOOK_SCREENS, buildBook, SCREEN_H } from '../utils/view.js'

Page({
  build() {
    setStatusBarVisible(false)
    setScrollMode({ mode: SCROLL_MODE_SWIPER, options: { height: SCREEN_H, count: BOOK_SCREENS } })
    const canvas = createCanvas((a) => {
      const { book } = load()
      let patch = { finished: a.finished }
      if (a.goal) patch = { goal: book.goal + a.by * a.goal.step }
      if (a.pages) patch = { pages: book.pages + a.by * a.pages.step }
      canvas(buildBook(act(setBook, patch), Date.now()))
    })
    canvas(buildBook(load(), Date.now()))
  },
})
