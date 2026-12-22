// Woken by @zos/alarm (600 ms limit, no timers, no UI). Reminds only when nothing was
// drunk since the alarm was planned, then plans one more so the chain keeps going.
import { notify } from '@zos/notification'
import { load, syncAlarms } from '../utils/store.js'
import { reminderFor } from '../utils/water.js'

AppService({
  onInit() {
    const now = Date.now()
    const message = reminderFor(load(), now)
    if (message) notify({ ...message, actions: [], vibrate: 5 })
    syncAlarms(now, { allowed: true })
  },
})
