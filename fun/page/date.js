import { setStatusBarVisible } from '@zos/ui'
import { back } from '@zos/router'
import { addItem, NAMES, newDraft, stepDate } from '../utils/countdown.js'
import { createCanvas } from '../utils/draw.js'
import { update } from '../utils/store.js'
import { buildAddDate } from '../utils/view.js'

let name

// Step 2 of adding: the date of a custom countdown.
Page({
  onInit(params) {
    name = NAMES.includes(params) ? params : NAMES[0]
  },
  build() {
    setStatusBarVisible(false)
    let draft = newDraft(name, Date.now())
    const canvas = createCanvas((action) => {
      const now = Date.now()
      if (action.save) {
        update((s) => ({ ...s, countdowns: addItem(s.countdowns, draft) }))
        back()
        return
      }
      if (action.step) draft = stepDate(draft, action.step.key, action.step.by, now)
      if (action.yearly !== undefined) draft = { ...draft, yearly: action.yearly }
      canvas(buildAddDate(draft, now))
    })
    canvas(buildAddDate(draft, Date.now()))
  },
})
