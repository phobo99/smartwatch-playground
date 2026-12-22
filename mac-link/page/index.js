import { setStatusBarVisible, showToast } from '@zos/ui'
import { setPageBrightTime } from '@zos/display'
import { SCROLL_MODE_SWIPER, setScrollMode } from '@zos/page'
import { push } from '@zos/router'
import { Vibrator, VIBRATOR_SCENE_NOTIFICATION } from '@zos/sensor'
import { localStorage } from '@zos/storage'
import { BasePage } from '@zeppos/zml/base-page'
import { checkJobs, parseSeen, SEEN_KEY } from '../utils/alerts.js'
import { createCanvas } from '../utils/draw.js'
import { ask } from '../utils/phone.js'
import { parseSettings, SETTINGS_KEY } from '../utils/settings.js'
import { actionToast, buildScreens, CACHE_KEY, CONFIRM, parseCache, SCREEN_COUNT, SCREEN_H } from '../utils/view.js'

const BRIGHT_MS = 120000

Page(
  BasePage({
    build() {
      this.closed = false
      setStatusBarVisible(false) // it would cover the header on square screens
      setPageBrightTime({ brightTime: BRIGHT_MS })
      setScrollMode({ mode: SCROLL_MODE_SWIPER, options: { height: SCREEN_H, count: SCREEN_COUNT } })
      this.vibrator = new Vibrator()
      this.seen = parseSeen(localStorage.getItem(SEEN_KEY, ''))
      this.view = {
        cache: parseCache(localStorage.getItem(CACHE_KEY, '')), error: null, errors: 0, confirm: null, sending: null,
      }
      this.canvas = createCanvas((action) => this.act(action))
      this.poll()
    },

    // Back from a list page: show its ticks without waiting for the next request.
    onResume() {
      if (!this.canvas) return
      const cache = parseCache(localStorage.getItem(CACHE_KEY, ''))
      if (cache) this.view.cache = cache
      this.draw()
    },

    onDestroy() {
      this.closed = true
      clearTimeout(this.timer)
      if (this.vibrator) this.vibrator.stop()
    },

    act(action) {
      if (action.refresh) return this.poll()
      if (action.page) return push({ url: action.page })
      if (action.open) return push({ url: 'page/list', params: action.open })
      if (action.cancel) return this.set({ confirm: null })
      if (action.confirm) {
        const control = this.view.confirm
        this.set({ confirm: null })
        return this.send({ method: 'CONTROL', action: control }, 'control')
      }
      if (action.control) {
        if (CONFIRM[action.control]) return this.set({ confirm: action.control })
        return this.send({ method: 'CONTROL', action: action.control }, 'control')
      }
      if (action.note !== undefined) return this.send({ method: 'NOTE', preset: action.note }, 'note')
    },

    set(change) {
      this.view = { ...this.view, ...change }
      this.draw()
    },

    draw() {
      // Read again each time: the settings page may have changed them meanwhile.
      this.settings = parseSettings(localStorage.getItem(SETTINGS_KEY, ''))
      this.canvas(buildScreens({ ...this.view, busy: this.busy, settings: this.settings }, Date.now()))
    },

    // One action at a time; polling goes on meanwhile.
    send(req, kind) {
      if (this.view.sending) return
      this.set({ sending: kind })
      ask(this, req).then((result) => {
        if (this.closed) return
        if (result.ok && result.audio && this.view.cache) this.save({ ...this.view.cache, audio: result.audio })
        this.set({ sending: null })
        showToast({ text: actionToast(req, result) })
      })
    },

    save(cache) {
      this.view.cache = cache
      // The list page and the swipe widget read this.
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache))
    },

    // One request at a time; the next one is scheduled when this one ends.
    poll() {
      if (this.busy) return
      this.busy = true
      clearTimeout(this.timer)
      this.draw()
      const start = Date.now()
      ask(this, { method: 'STATE' }).then((result) => {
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
        const { jobs, calendar, lists, audio } = result
        this.save({ at: Date.now(), jobs, calendar, lists, audio })
      }
      this.draw()
      if (result.ok) this.alert(result.jobs)
    },

    alert(jobs) {
      const { seen, messages } = checkJobs(this.seen, jobs, this.settings.vibrate)
      if (seen !== this.seen) localStorage.setItem(SEEN_KEY, `${seen}`)
      this.seen = seen
      if (!messages.length) return
      this.vibrator.start({ mode: VIBRATOR_SCENE_NOTIFICATION })
      showToast({ text: messages.slice(0, 3).join('\n') })
    },
  }),
)
