import { setStatusBarVisible, showToast } from '@zos/ui'
import { SCROLL_MODE_FREE, setScrollMode } from '@zos/page'
import { localStorage } from '@zos/storage'
import { BasePage } from '@zeppos/zml/base-page'
import { createCanvas } from '../utils/draw.js'
import { ask } from '../utils/phone.js'
import { actionToast, buildList, CACHE_KEY, parseCache } from '../utils/view.js'

// One list from the last result; a tap ticks an item on the Mac.
Page(
  BasePage({
    onInit(params) {
      this.name = typeof params === 'string' ? params : ''
    },

    build() {
      this.closed = false
      setStatusBarVisible(false)
      setScrollMode({ mode: SCROLL_MODE_FREE })
      this.canvas = createCanvas(({ tick }) => this.tick(tick))
      this.draw()
    },

    onDestroy() {
      this.closed = true
    },

    list() {
      const cache = parseCache(localStorage.getItem(CACHE_KEY, ''))
      return { cache, list: cache && cache.lists.find((l) => l.name === this.name) }
    },

    draw() {
      this.canvas(buildList(this.list().list))
    },

    // Shown at once; put back if the Mac did not take it.
    mark(index, text, done) {
      const { cache, list } = this.list()
      if (!list || !list.items[index] || list.items[index].text !== text) return
      list.items[index].done = done
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache))
      if (!this.closed) this.draw()
    },

    tick(index) {
      const item = this.list().list.items[index]
      if (!item || this.pending) return
      this.pending = true
      const req = { method: 'TICK', list: this.name, text: item.text, done: !item.done }
      this.mark(index, item.text, req.done)
      ask(this, req).then((result) => {
        this.pending = false
        if (!result.ok || result.result !== 'done') {
          this.mark(index, item.text, item.done)
          if (!this.closed) showToast({ text: actionToast(req, result) })
        }
      })
    },
  }),
)
