// Woken by @zos/alarm for a bill reminder, or by the "Đã trả" button of that notification.
// One run may take 600 ms: no timers, no UI. It plans the next reminder itself, so
// reminders keep coming while the app stays closed.
import { notify } from '@zos/notification'
import { reminderAt } from '../utils/bills.js'
import { loadCfg, payBill, SERVICE, syncAlarms } from '../utils/store.js'

AppService({
  onInit(param) {
    const [kind, a, b] = `${param || ''}`.split(':')
    if (kind === 'p') {
      payBill(Number(a), b)
      return
    }
    if (kind === 'r') {
      const message = reminderAt(loadCfg().bills, Number(a))
      if (message) {
        notify({
          title: message.title,
          content: message.content,
          actions: message.paid ? [{ text: 'Đã trả', file: SERVICE, param: `p:${message.paid.k}:${message.paid.ym}` }] : [],
          vibrate: 5,
        })
      }
    }
    syncAlarms()
  },
})
