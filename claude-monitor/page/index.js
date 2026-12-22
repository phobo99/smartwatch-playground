import { setStatusBarVisible, showToast } from '@zos/ui'
import { setPageBrightTime } from '@zos/display'
import { SCROLL_MODE_SWIPER, setScrollMode } from '@zos/page'
import { push } from '@zos/router'
import { Vibrator, VIBRATOR_SCENE_NOTIFICATION } from '@zos/sensor'
import { localStorage } from '@zos/storage'
import { BasePage } from '@zeppos/zml/base-page'
import { ALERTS_KEY, checkAlerts, parseAlerted } from '../utils/alerts.js'
import { createCanvas } from '../utils/draw.js'
import { parseSettings, SETTINGS_KEY } from '../utils/settings.js'
import { buildScreens, CACHE_KEY, parseCache, SCREEN_H, screenNames } from '../utils/view.js'

const PHONE_TIMEOUT = 20000
const BRIGHT_MS = 120000

Page(
  BasePage({
    build() {
      setStatusBarVisible(false) // it would cover the header on square screens
      setPageBrightTime({ brightTime: BRIGHT_MS })
      this.vibrator = new Vibrator()
      this.memory = { usage: parseAlerted(localStorage.getItem(ALERTS_KEY, '')) }
      this.view = { cache: parseCache(localStorage.getItem(CACHE_KEY, '')), error: null, errors: 0 }
      this.canvas = createCanvas((action) => {
        if (action.refresh) this.poll()
        else push(action.open ? { url: 'page/session', params: action.open } : { url: action.page })
      })
      this.poll()
    },

    onDestroy() {
      this.closed = true
      clearTimeout(this.timer)
      clearTimeout(this.phoneTimer)
      if (this.vibrator) this.vibrator.stop()
    },

    draw() {
      // Read again each time: the settings page may have changed them meanwhile.
      this.settings = parseSettings(localStorage.getItem(SETTINGS_KEY, ''))
      const count = screenNames(this.settings).length
      if (count !== this.count) {
        this.count = count
        setScrollMode({ mode: SCROLL_MODE_SWIPER, options: { height: SCREEN_H, count } })
      }
      this.canvas(buildScreens({ ...this.view, busy: this.busy, settings: this.settings }, Date.now()))
    },

    // One request at a time; the next one is scheduled when this one ends.
    poll() {
      if (this.busy) return
      this.busy = true
      clearTimeout(this.timer)
      this.draw()
      const start = Date.now()
      const noPhone = new Promise((resolve, reject) => {
        this.phoneTimer = setTimeout(() => reject(new Error('timeout')), PHONE_TIMEOUT)
      })
      Promise.race([this.request({ method: 'SESSIONS' }), noPhone])
        .then((reply) => (typeof reply === 'string' ? JSON.parse(reply) : reply))
        .catch((err) => ({ ok: false, error: 'no_phone', detail: String((err && err.message) || '') }))
        .then((result) => {
          clearTimeout(this.phoneTimer)
          if (this.closed) return
          this.busy = false
          this.show(result, Date.now() - start)
          this.timer = setTimeout(() => this.poll(), this.settings.poll * 1000)
        })
    },

    show(result, total) {
      const errors = result.ok ? 0 : this.view.errors + 1
      this.view = { ...this.view, ms: result.ms, total, errors, error: result.ok ? null : result }
      if (result.ok) {
        const { usage, chart, today, sessions, diag } = result
        // watch: the fields that reached the watch, next to what the phone saw.
        this.view.cache = { at: Date.now(), usage, chart, today, sessions, diag: diag ? { ...diag, watch: Object.keys(result).join(',') } : null }
        // The list, the detail page and the swipe widget read this.
        localStorage.setItem(CACHE_KEY, JSON.stringify(this.view.cache))
      }
      this.draw()
      if (result.ok) this.alert(result)
    },

    alert(result) {
      const { memory, messages } = checkAlerts(this.memory, result, this.settings, Date.now())
      this.memory = memory
      if (!messages.length) return
      localStorage.setItem(ALERTS_KEY, JSON.stringify(memory.usage)) // once per window, also after reopening
      this.vibrator.start({ mode: VIBRATOR_SCENE_NOTIFICATION })
      showToast({ text: messages.slice(0, 3).join('\n') })
    },
  }),
)
