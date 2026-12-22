import { localStorage } from '@zos/storage'
import { setStatusBarVisible } from '@zos/ui'
import { BasePage } from '@zeppos/zml/base-page'
import { createCanvas } from '../utils/draw.js'
import { findPr, readCache, readDetail, readSettings, saveDetail } from '../utils/model.js'
import { buildDetail } from '../utils/view.js'

const FRESH_MS = 5 * 60000

Page(
  BasePage({
    onInit(params) {
      this.pr = JSON.parse(params)
    },

    build() {
      setStatusBarVisible(false)
      const saved = readDetail(localStorage, this.pr)
      const summary = findPr(readCache(localStorage).data, this.pr)
      this.view = { pr: this.pr, summary, saved, settings: readSettings(localStorage), error: null, loading: false }
      this.canvas = createCanvas(() => this.load())
      // Ask again when the saved numbers are old, or the list has seen a newer change.
      const changed = saved && summary && summary.updated > saved.detail.updated
      if (saved && !changed && Date.now() - saved.at < FRESH_MS) this.draw()
      else this.load()
    },

    onDestroy() {
      this.closed = true
    },

    draw() {
      this.canvas(buildDetail(this.view, Date.now()))
    },

    load() {
      if (this.closed || this.view.loading) return
      this.view.loading = true
      this.draw()
      this.request({ method: 'GET_PR', params: this.pr }, { timeout: 30000 })
        .catch(() => ({ ok: false, error: { code: 'phone' } }))
        .then((result) => {
          if (this.closed) return
          this.view.loading = false
          this.view.error = result.ok ? null : result.error
          if (result.ok) {
            this.view.saved = { detail: result.detail, at: Date.now() }
            saveDetail(localStorage, this.pr, result.detail, this.view.saved.at)
          }
          this.draw()
        })
    },
  }),
)
