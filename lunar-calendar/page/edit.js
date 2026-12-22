import { setStatusBarVisible } from '@zos/ui'
import { showToast } from '@zos/interaction'
import { back, push } from '@zos/router'
import { syncAlarms } from '../utils/alarms.js'
import { toLunar } from '../utils/calendar.js'
import { createCanvas } from '../utils/draw.js'
import { MAX_MINE, PEOPLE, TYPES } from '../utils/events.js'
import { loadMine, saveMine, session, todayJd } from '../utils/store.js'
import { buildEdit } from '../utils/view.js'

// field: [first value, number of values]; steps wrap around.
const RANGE = { type: [0, TYPES.length], who: [0, PEOPLE.length], day: [1, 30], month: [1, 12] }

let params

Page({
  // params: the position of a saved event, "new", or "new:<lunar day>:<lunar month>".
  onInit(value) {
    params = value || 'new'
  },
  build() {
    setStatusBarVisible(false)
    const today = todayJd()
    const mine = loadMine()
    const [target, day, month] = params.split(':')
    const saved = mine[Number(target)]
    const start = toLunar(today)
    let event = saved || { type: 0, who: 0, day: Number(day) || start.day, month: Number(month) || start.month }
    // Back from its checklist: the unsaved changes, with the list as it was saved there.
    const kept = session().edit
    session().edit = null
    if (saved && kept && kept.params === params) {
      event = { ...kept.event }
      delete event.items
      if (saved.items) event.items = saved.items
    }
    let confirming = false

    function finish(list) {
      saveMine(list)
      syncAlarms()
      back()
    }

    const canvas = createCanvas((action) => {
      if (action.items) {
        session().edit = { params, event }
        push({ url: 'page/items', params: target })
        return
      }
      if (action.save) {
        if (saved) finish(mine.map((e) => (e === saved ? event : e)))
        else if (mine.length >= MAX_MINE) showToast({ content: `Tối đa ${MAX_MINE} sự kiện` })
        else finish([...mine, event])
        return
      }
      if (action.remove && confirming) {
        finish(mine.filter((e) => e !== saved))
        return
      }
      confirming = Boolean(action.remove)
      if (action.field) {
        const [first, count] = RANGE[action.field]
        const value = (event[action.field] - first + action.by + count) % count + first
        event = { ...event, [action.field]: value }
      }
      draw()
    })
    const draw = () => canvas(buildEdit({ event, isNew: !saved, confirming }, today))
    draw()
  },
})
