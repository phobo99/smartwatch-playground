// Woken once by @zos/alarm at the end of a phase (600 ms limit, no timers, no UI).
// It only notifies: everything it needs is in the alarm's param, and the app works out
// the new state from the saved end timestamp when it is opened.
import { notify } from '@zos/notification'
import { messageFor } from '../utils/pomodoro.js'

AppService({
  onInit(param) {
    notify({ ...messageFor(param), actions: [] })
  },
})
