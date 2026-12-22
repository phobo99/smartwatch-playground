import { setStatusBarVisible } from '@zos/ui'
import { showToast } from '@zos/interaction'
import { push } from '@zos/router'
import { syncAlarms } from '../utils/alarms.js'
import { recordCall, WHO } from '../utils/calls.js'
import { createCanvas } from '../utils/draw.js'
import { loadCalls, loadSettings, saveCalls, todayJd } from '../utils/store.js'
import { buildCalls } from '../utils/view.js'

let called = false // alarms are planned again on leaving, not on every tap

Page({
  build() {
    setStatusBarVisible(false)
    const today = todayJd()
    const mode = loadSettings().calls
    let people = loadCalls()
    const canvas = createCanvas((action) => {
      if (action.edit !== undefined) {
        push({ url: 'page/call', params: `${action.edit}` })
        return
      }
      people = recordCall(people, action.call, today)
      saveCalls(people)
      called = true
      const person = people[action.call]
      showToast({ content: person.last === today ? `Đã ghi: gọi ${WHO[person.who]} hôm nay` : 'Đã bỏ lần gọi' })
      draw()
    })
    const draw = () => canvas(buildCalls(people, today, mode))
    draw()
  },
  onDestroy() {
    if (called) syncAlarms()
    called = false
  },
})
