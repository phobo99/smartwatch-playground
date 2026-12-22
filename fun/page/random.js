import { setStatusBarVisible } from '@zos/ui'
import { SCROLL_MODE_SWIPER, setScrollMode } from '@zos/page'
import { createCanvas } from '../utils/draw.js'
import { animate, watchShake } from '../utils/live.js'
import { KINDS, roll, stepCount, stepRange } from '../utils/random.js'
import { load, update } from '../utils/store.js'
import { buildRandom, RANDOM_SCREENS, SCREEN_H } from '../utils/view.js'

let shake
let stopRoll = () => {}
let canvas
let results
let screen = 0

const draw = () => canvas(buildRandom(load(), results, !!shake))

function start(kind) {
  if (results.rolling) return
  const s = load()
  stopRoll = animate(
    () => roll(kind, s, Math.random),
    (value, rolling) => {
      results = { ...results, [kind]: value, rolling: rolling ? kind : null }
      draw()
    },
    (value) => {
      if (kind !== 'coin') return
      const tally = results.tally || { heads: 0, tails: 0 }
      results = { ...results, tally: { ...tally, [value]: tally[value] + 1 } }
      draw()
    },
  )
}

function act(action) {
  if (action.roll) return start(action.roll)
  if (results.rolling) return
  const { key, by } = action.step
  update((s) => (action.range ? { ...s, range: stepRange(s.range, key, by) } : stepCount(s, key, by)))
  // A new count of dice or people makes the old result meaningless.
  if (key === 'dice') results = { ...results, dice: undefined }
  if (key === 'people') results = { ...results, people: undefined }
  if (action.range) results = { ...results, number: undefined }
  draw()
}

Page({
  build() {
    setStatusBarVisible(false)
    results = {}
    screen = 0
    setScrollMode({
      mode: SCROLL_MODE_SWIPER,
      options: { height: SCREEN_H, count: RANDOM_SCREENS, modeParams: { on_page: (index) => { screen = index } } },
    })
    canvas = createCanvas(act)
    shake = watchShake(() => start(KINDS[screen]))
    draw()
  },
  onDestroy() {
    stopRoll()
    if (shake) shake.stop()
    shake = null
  },
})
