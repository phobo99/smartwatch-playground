import { setStatusBarVisible } from '@zos/ui'
import { SCROLL_MODE_SWIPER, setScrollMode } from '@zos/page'
import { createCanvas } from '../utils/draw.js'
import { dayKey, setTarget, setValue } from '../utils/habits.js'
import { act, load } from '../utils/store.js'
import { buildHabit, HABIT_SCREENS, SCREEN_H } from '../utils/view.js'

let id
let day

Page({
  onInit(params) {
    id = params
    day = dayKey(Date.now())
  },
  build() {
    setStatusBarVisible(false)
    setScrollMode({ mode: SCROLL_MODE_SWIPER, options: { height: SCREEN_H, count: HABIT_SCREENS } })
    const canvas = createCanvas((a) => {
      let state
      if (a.day) {
        day = a.day
        state = load()
      } else if (a.set) state = act(setValue, a.set)
      else if (a.value) state = act(setValue, { ...a.value, value: a.value.value + a.by * a.value.step })
      else if (a.target) state = act(setTarget, { id: a.target.id, target: a.target.target + a.by * a.target.step })
      canvas(buildHabit(state, id, Date.now(), day))
    })
    canvas(buildHabit(load(), id, Date.now(), day))
  },
})
