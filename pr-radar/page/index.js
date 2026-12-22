import { setPageBrightTime } from '@zos/display'
import {
  getSwiperIndex, SCROLL_ANIMATION_NONE, SCROLL_MODE_SWIPER, setScrollMode, swipeToIndex,
} from '@zos/page'
import { push, replace } from '@zos/router'
import { Vibrator, VIBRATOR_SCENE_NOTIFICATION } from '@zos/sensor'
import { localStorage } from '@zos/storage'
import { setStatusBarVisible } from '@zos/ui'
import { BasePage } from '@zeppos/zml/base-page'
import { createCanvas } from '../utils/draw.js'
import { findNews, queryOf, readCache, readSettings, saveCache } from '../utils/model.js'
import { buildHome, SCREEN_H, screenCount } from '../utils/view.js'

const AUTO_MS = 60000
const FRESH_MS = 60000 // coming back from another page does not ask GitHub again

Page(
  BasePage({
    build() {
      setStatusBarVisible(false) // it would cover the header on square screens
      const settings = readSettings(localStorage)
      const count = screenCount(settings)
      setScrollMode({ mode: SCROLL_MODE_SWIPER, options: { height: SCREEN_H, count } })
      if (settings.auto) setPageBrightTime({ brightTime: AUTO_MS * 2 })
      this.vibrator = new Vibrator()
      this.settingsText = JSON.stringify(settings)
      this.query = JSON.stringify(queryOf(settings))
      this.view = { settings, error: null, loading: false, ...readCache(localStorage) }
      this.canvas = createCanvas((action) => this.act(action))

      // Opening another page destroys this one, so the position is kept in the app.
      const { screen = 0, loadedAt = 0, lastError = null } = this.globalData
      const fresh = this.view.query === this.query && Date.now() - loadedAt < FRESH_MS
      if (fresh) {
        this.view.error = lastError
        this.draw()
        this.schedule()
      } else {
        this.load()
      }
      if (screen > 0 && screen < count) swipeToIndex({ index: screen, animation: SCROLL_ANIMATION_NONE })
    },

    // Only some system versions keep this page alive below the settings page.
    onResume() {
      if (this.settingsText && JSON.stringify(readSettings(localStorage)) !== this.settingsText) {
        replace({ url: 'page/index' })
      }
    },

    onDestroy() {
      this.closed = true
      clearTimeout(this.timer)
      if (this.vibrator) this.vibrator.stop()
    },

    act(action) {
      if (this.closed) return
      if (action.refresh) {
        this.load()
        return
      }
      this.globalData.screen = (getSwiperIndex() || 1) - 1
      if (action.list) push({ url: 'page/list', params: action.list })
      else if (action.settings) push({ url: 'page/settings' })
      else if (action.open) push({ url: 'page/detail', params: JSON.stringify(action.open) })
    },

    draw() {
      this.canvas(buildHome(this.view, Date.now()))
    },

    schedule() {
      if (!this.view.settings.auto) return
      const retryAt = (this.view.error && this.view.error.retryAt) || 0
      this.timer = setTimeout(() => this.load(), Math.max(AUTO_MS, retryAt - Date.now()))
    },

    // One request at a time; the next one is scheduled when this one ends.
    load() {
      if (this.view.loading) return
      clearTimeout(this.timer)
      this.view.loading = true
      this.draw()
      const start = Date.now()
      this.request({ method: 'GET_PRS', params: queryOf(this.view.settings) }, { timeout: 30000 })
        .catch(() => ({ ok: false, error: { code: 'phone' } }))
        .then((result) => {
          if (this.closed) return
          this.show(result, start)
          this.schedule()
        })
    },

    show(result, start) {
      const now = Date.now()
      this.view.loading = false
      this.view.ms = now - start
      this.view.error = result.ok ? null : result.error
      this.globalData.lastError = this.view.error
      if (result.ok) {
        const { data, login, limit } = result
        const { settings, data: before, updatedAt, query } = this.view
        // The first load after opening the app does not buzz: the user is already looking.
        const comparable = this.globalData.loadedAt && before && query === this.query
        const news = comparable ? findNews(before, data, updatedAt) : null
        if (news && settings.vibrate && news.review + news.failing > 0) {
          this.vibrator.start({ mode: VIBRATOR_SCENE_NOTIFICATION })
        }
        const cache = { data, login, limit, updatedAt: now, query: this.query }
        // The other pages and the swipe widget read this.
        saveCache(localStorage, cache)
        this.globalData.loadedAt = now
        this.view = { ...this.view, ...cache, news }
      }
      this.draw()
    },
  }),
)
