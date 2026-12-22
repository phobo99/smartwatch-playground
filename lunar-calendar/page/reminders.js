import { setStatusBarVisible } from '@zos/ui'
import { askPermission, isAllowed, syncAlarms } from '../utils/alarms.js'
import { createCanvas } from '../utils/draw.js'
import { CALL_WHEN } from '../utils/calls.js'
import { EVENING_HOURS, MORNING_HOURS, WHEN } from '../utils/reminders.js'
import { loadPlan, loadSettings, saveSettings } from '../utils/store.js'
import { buildReminders } from '../utils/view.js'

const HOURS = { evening: EVENING_HOURS, morning: MORNING_HOURS }

const SETTLE_MS = 700 // alarms are set once the user stops tapping, not on every tap

let timer = null

Page({
  build() {
    setStatusBarVisible(false)
    let settings = loadSettings()
    const draw = () => canvas(buildReminders(settings, loadPlan(), isAllowed(), timer !== null))
    const sync = () => {
      clearTimeout(timer)
      timer = null
      syncAlarms(true)
      draw()
    }
    const canvas = createCanvas(({ cycle }) => {
      const choices = HOURS[cycle] || (cycle === 'calls' ? CALL_WHEN : WHEN).map((_, i) => i)
      const next = choices[(choices.indexOf(settings[cycle]) + 1) % choices.length]
      settings = { ...settings, [cycle]: next }
      saveSettings(settings)
      askPermission(sync)
      clearTimeout(timer)
      timer = setTimeout(sync, SETTLE_MS)
      draw()
    })
    draw()
  },
  onDestroy() {
    if (timer === null) return
    clearTimeout(timer)
    timer = null
    syncAlarms(true)
  },
})
