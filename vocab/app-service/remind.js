// Woken once a day by @zos/alarm (600 ms limit, no timers, no UI).
// Tells how many cards wait today, then sets the alarm for tomorrow.
import { notify } from '@zos/notification'
import { reminderText } from '../utils/srs.js'
import { armReminder, load, save } from '../utils/store.js'

AppService({
  onInit() {
    const now = Date.now()
    let s = null
    try { s = load() } catch (e) { s = null }
    if (s && !s.cfg.remind.on) return
    const message = s ? reminderText(s, now) : { title: 'Từ vựng', content: 'Đến giờ ôn từ vựng.' }
    if (message) notify({ ...message, actions: [] })
    if (s) save(armReminder(s, now, true))
  },
})
