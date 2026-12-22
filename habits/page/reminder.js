import { setStatusBarVisible, showToast } from '@zos/ui'
import { notify } from '@zos/notification'
import { createCanvas } from '../utils/draw.js'
import { setReminder } from '../utils/habits.js'
import { messageFor } from '../utils/remind.js'
import { act, askPermission, load, loadPlan, syncAlarms } from '../utils/store.js'
import { buildReminder } from '../utils/view.js'

const SETTLE_MS = 700 // alarms are set once the user stops tapping, not on every tap

let timer = null

function settleNow() {
  if (timer === null) return
  clearTimeout(timer)
  timer = null
  syncAlarms(true)
}

Page({
  build() {
    setStatusBarVisible(false)
    let refused = false
    const draw = () => canvas(buildReminder(load(), loadPlan(), refused))
    const later = () => {
      clearTimeout(timer)
      timer = setTimeout(() => { settleNow(); draw() }, SETTLE_MS)
    }
    const canvas = createCanvas((a) => {
      const { reminder } = load()
      if (a.test) {
        const state = load()
        const message = messageFor(state, Date.now())
          || { title: 'Thói quen', content: state.active.length ? 'Hôm nay đã xong hết. Giỏi lắm!' : 'Chưa chọn thói quen nào.' }
        // Ask first: without the permission notify() fails silently. It returns 0 on failure.
        askPermission((allowed) => {
          refused = !allowed
          const sent = allowed && notify({ ...message, actions: [], vibrate: 5 })
          showToast({ text: sent ? 'Đã gửi. Xem trong mục Thông báo' : allowed ? 'Đồng hồ không gửi được' : 'Chưa có quyền thông báo' })
          draw()
        })
        return
      }
      if (a.on === true) {
        // Ask first; a refusal leaves the reminder off.
        askPermission((allowed) => {
          refused = !allowed
          if (allowed) {
            act(setReminder, { on: true })
            syncAlarms(true)
          }
          draw()
        })
        return
      }
      if (a.on === false) {
        refused = false
        act(setReminder, { on: false })
        clearTimeout(timer)
        timer = null
        syncAlarms(true)
      } else if (a.hour) {
        act(setReminder, { hour: reminder.hour + a.by * a.hour.step })
        later()
      } else if (a.minute) {
        act(setReminder, { minute: reminder.minute + a.by * a.minute.step })
        later()
      }
      draw()
    })
    draw()
  },
  onDestroy() {
    settleNow()
  },
})
