import { setStatusBarVisible } from '@zos/ui'
import { SCROLL_MODE_FREE, setScrollMode } from '@zos/page'
import { createCanvas } from '../utils/draw.js'
import { buzz, loadToday } from '../utils/live.js'
import { answer, dayKey } from '../utils/quiz.js'
import { update } from '../utils/store.js'
import { buildQuiz } from '../utils/view.js'

Page({
  build() {
    setStatusBarVisible(false)
    setScrollMode({ mode: SCROLL_MODE_FREE })
    const canvas = createCanvas((action) => {
      const now = Date.now()
      const today = dayKey(now)
      // After midnight the tap was meant for yesterday's question: show today's instead.
      if (loadToday(now).quiz.day !== action.day) return canvas(buildQuiz(loadToday(now), today))
      const s = update((state) => ({ ...state, quiz: answer(state.quiz, today, action.answer) }))
      buzz()
      return canvas(buildQuiz(s, today))
    })
    const now = Date.now()
    canvas(buildQuiz(loadToday(now), dayKey(now)))
  },
})
