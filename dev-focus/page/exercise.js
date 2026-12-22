// Walks through the exercise of the current break, step by step.
import { setStatusBarVisible } from '@zos/ui'
import { setPageBrightTime } from '@zos/display'
import { back } from '@zos/router'
import { Vibrator, VIBRATOR_SCENE_SHORT_MIDDLE } from '@zos/sensor'
import { createCanvas } from '../utils/draw.js'
import { begin, isDone, nextStep, sessionAt } from '../utils/exercise.js'
import { breakMove, doneMove } from '../utils/pomodoro.js'
import { act, load } from '../utils/store.js'
import { buildExercise } from '../utils/view.js'

let timer

Page({
  build() {
    setStatusBarVisible(false)
    // Keep the screen on for the whole routine; reset when the page closes.
    setPageBrightTime({ brightTime: 180000 })
    let state = load()
    const { breakNo } = state
    // Opened outside a break (or with exercises off): the last routine, or the first.
    const id = breakMove(state) >= 0 ? state.routine : Math.max(0, state.routine)
    let session = begin(id, Date.now())
    let shown = ''
    const vibrator = new Vibrator()

    const finish = () => { state = act(doneMove, breakNo) }
    function show(next) {
      const now = Date.now()
      const changed = next.step !== session.step
      session = next
      if (changed) {
        vibrator.start({ mode: VIBRATOR_SCENE_SHORT_MIDDLE }) // a short tap between steps
        if (isDone(session)) finish()
      }
      const key = `${session.step} ${Math.ceil((session.end - now) / 1000)}`
      if (key === shown && !changed) return
      shown = key
      canvas(buildExercise(session, now, state))
    }
    const canvas = createCanvas((action) => {
      if (action.close) back()
      else if (action.next) show(nextStep(session, Date.now()))
    })
    canvas(buildExercise(session, Date.now(), state))
    // Timers stop while the screen is off; the step ends are timestamps, so it catches up.
    timer = setInterval(() => show(sessionAt(session, Date.now())), 250)
  },
  onDestroy() {
    clearInterval(timer)
  },
})
