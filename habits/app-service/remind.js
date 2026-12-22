// Woken once a day by @zos/alarm (600 ms limit, no timers, no UI).
// Notifies only when something is left to do, then sets the alarm one chain later.
import { notify } from '@zos/notification'
import { messageFor, parseParam } from '../utils/remind.js'
import { extendChain, load } from '../utils/store.js'

AppService({
  onInit(param) {
    const { time, days } = parseParam(param)
    let state = null
    try {
      state = load()
    } catch (e) {
      state = null
    }
    if (state && !state.reminder.on) return
    const message = state ? messageFor(state, Date.now()) : { title: 'Thói quen', content: 'Mở app để xem việc hôm nay.' }
    if (message) notify({ ...message, actions: [] })
    if (time && days) extendChain(time, days)
  },
})
