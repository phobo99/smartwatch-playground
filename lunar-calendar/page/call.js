import { setStatusBarVisible } from '@zos/ui'
import { showToast } from '@zos/interaction'
import { back } from '@zos/router'
import { syncAlarms } from '../utils/alarms.js'
import { EVERY, MAX_AGO, MAX_CALLS, WHO } from '../utils/calls.js'
import { createCanvas } from '../utils/draw.js'
import { loadCalls, saveCalls, todayJd } from '../utils/store.js'
import { buildCall } from '../utils/view.js'

// "Lần gọi cuối": not known yet, then today, yesterday ... MAX_AGO days ago.
const AGO = [null, ...Array.from({ length: MAX_AGO + 1 }, (_, i) => i)]
const wrap = (list, value, by) => list[(list.indexOf(value) + by + list.length) % list.length]

let params

Page({
  // params: the position of a saved person, or "new".
  onInit(value) {
    params = value || 'new'
  },
  build() {
    setStatusBarVisible(false)
    const today = todayJd()
    const people = loadCalls()
    const saved = people[Number(params)]
    // A new person: the first one not on the list yet.
    const free = WHO.findIndex((_, i) => !people.some((p) => p.who === i))
    let person = saved || { who: Math.max(0, free), every: 7, last: null, prev: null }
    let ago = person.last === null ? null : today - person.last
    let confirming = false

    function finish(list) {
      saveCalls(list)
      syncAlarms()
      back()
    }

    const canvas = createCanvas((action) => {
      if (action.save) {
        const last = ago === null ? null : today - ago
        const result = { ...person, last, prev: last === person.last ? person.prev : null }
        if (saved) finish(people.map((p) => (p === saved ? result : p)))
        else if (people.length >= MAX_CALLS) showToast({ content: `Tối đa ${MAX_CALLS} người` })
        else finish([...people, result])
        return
      }
      if (action.remove && confirming) {
        finish(people.filter((p) => p !== saved))
        return
      }
      confirming = Boolean(action.remove)
      if (action.field === 'who') person = { ...person, who: (person.who + action.by + WHO.length) % WHO.length }
      if (action.field === 'every') person = { ...person, every: wrap(EVERY, person.every, action.by) }
      // More than MAX_AGO days ago stays as it is until changed.
      if (action.field === 'ago') ago = AGO.indexOf(ago) < 0 ? MAX_AGO : wrap(AGO, ago, action.by)
      draw()
    })
    const draw = () => canvas(buildCall({ person, ago, isNew: !saved, confirming }))
    draw()
  },
})
