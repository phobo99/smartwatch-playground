// Woken once by @zos/alarm (600 ms limit, no timers, no UI). The words were worked out
// when the alarm was set; param is only their key. Items ticked since then are left out.
import { notify } from '@zos/notification'
import { LocalStorage } from '@zos/storage'
import { parseTicks, reminderText } from '../utils/prep.js'

function textFor(key) {
  try {
    const storage = new LocalStorage()
    const plan = JSON.parse(storage.getItem('plan', ''))
    const note = plan.notes && plan.notes[key]
    return note ? reminderText(note, parseTicks(storage.getItem('ticks', ''))) : plan.texts[key]
  } catch (e) {
    return ''
  }
}

AppService({
  onInit(key) {
    notify({
      title: 'Lịch Âm',
      content: textFor(key) || 'Có ngày cần nhớ. Mở app để xem.',
      actions: [],
      vibrate: 5,
    })
  },
})
