import { setStatusBarVisible } from '@zos/ui'
import { showToast } from '@zos/interaction'
import { back } from '@zos/router'
import { syncAlarms } from '../utils/alarms.js'
import { createCanvas } from '../utils/draw.js'
import { mineName } from '../utils/events.js'
import { eventItems, MAX_ITEMS, toggleItem } from '../utils/prep.js'
import { loadMine, loadPrep, saveMine, savePrep } from '../utils/store.js'
import { buildItems } from '../utils/view.js'

const NAMES = { first: 'Mùng 1', full: 'Rằm' }

let params
let changed = false

Page({
  // params: "first", "full", or the position of an own event.
  onInit(value) {
    params = value || 'first'
  },
  build() {
    setStatusBarVisible(false)
    const prep = loadPrep()
    const mine = loadMine()
    const event = mine[Number(params)]
    const name = NAMES[params] || (event ? mineName(event) : '')
    let items = NAMES[params] ? prep[params] : event ? eventItems(event) : []

    const save = () => {
      if (NAMES[params]) savePrep({ ...prep, [params]: items })
      else if (event) saveMine(mine.map((e) => (e === event ? { ...e, items } : e)))
      changed = true
    }
    const canvas = createCanvas((action) => {
      if (action.done) {
        back()
        return
      }
      const next = toggleItem(items, action.item)
      if (next === items) showToast({ content: `Tối đa ${MAX_ITEMS} việc` })
      items = next
      save()
      draw()
    })
    const draw = () => canvas(buildItems(name, items))
    draw()
  },
  // Reminders carry the items, so they are planned again once the list is done.
  onDestroy() {
    if (changed) syncAlarms()
    changed = false
  },
})
