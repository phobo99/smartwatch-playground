// Woken by the 20-20-20 alarm (600 ms limit, no timers, no UI). It reminds, then sets the
// next reminder itself, so only one eye alarm exists at a time and the budget stays the same.
import { notify } from '@zos/notification'
import { LocalStorage } from '@zos/storage'
import { EYE_MESSAGE, eyeDue, eyeTimeFor, parseState, settle } from '../utils/pomodoro.js'
import { eyeParamTime, setEyeAlarm } from '../utils/eye-alarm.js'

AppService({
  onInit(param) {
    // Woken a bit early: still plan after the time this alarm stood for.
    const now = Math.max(Date.now(), eyeParamTime(param))
    const state = settle(parseState(new LocalStorage().getItem('state', ''), now), now)
    if (!eyeDue(state)) return
    notify({ ...EYE_MESSAGE, actions: [] })
    const next = eyeTimeFor(state, now + 1000)
    if (next) setEyeAlarm(next)
  },
})
