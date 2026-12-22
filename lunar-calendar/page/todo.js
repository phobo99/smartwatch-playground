import { setStatusBarVisible } from '@zos/ui'
import { showToast } from '@zos/interaction'
import { push } from '@zos/router'
import { syncAlarms } from '../utils/alarms.js'
import { countdowns } from '../utils/calendar.js'
import { dueCalls, recordCall, WHO } from '../utils/calls.js'
import { createCanvas } from '../utils/draw.js'
import { toggleTick } from '../utils/prep.js'
import { loadCalls, loadMine, loadPrep, loadTicks, saveCalls, saveTicks, todayJd } from '../utils/store.js'
import { todoLists } from '../utils/todo.js'
import { buildTodo } from '../utils/view.js'

let called = false // alarms are planned again on leaving, not on every tap

Page({
  build() {
    setStatusBarVisible(false)
    const today = todayJd()
    const lists = todoLists(today, loadMine(), loadPrep(), {})
    const counts = countdowns(today)
    let ticks = loadTicks()
    let people = loadCalls()
    // The people shown stay put while the page is open, even once called.
    const shown = dueCalls(people, today).map(({ index }) => index)
    const canvas = createCanvas((action) => {
      if (action.page) {
        push({ url: `page/${action.page}` })
        return
      }
      if (action.tick) {
        ticks = toggleTick(ticks, action.tick, action.item, today)
        saveTicks(ticks)
      } else if (action.call !== undefined) {
        people = recordCall(people, action.call, today)
        saveCalls(people)
        called = true
        const person = people[action.call]
        showToast({ content: person.last === today ? `Đã ghi: gọi ${WHO[person.who]} hôm nay` : 'Đã bỏ lần gọi' })
      }
      draw()
    })
    const draw = () => canvas(buildTodo({
      lists, counts, calls: shown.map((index) => ({ person: people[index], index })),
    }, ticks, today))
    draw()
  },
  onDestroy() {
    if (called) syncAlarms()
    called = false
  },
})
