// Page helpers: vibration, the shake sensor and the result animation.
// The swipe widget must not import this file: it pulls in @zos/sensor.
export { loadToday, openPage } from './today.js'
import { Accelerometer, checkSensor, FREQ_MODE_NORMAL, Vibrator, VIBRATOR_SCENE_DURATION } from '@zos/sensor'
import { createShake } from './random.js'

export function buzz() {
  try {
    const v = new Vibrator()
    v.setMode(VIBRATOR_SCENE_DURATION)
    v.start()
  } catch (e) {
    // no motor: nothing to do
  }
}

// Calls onShake when the wrist is shaken. Returns null when there is no sensor.
export function watchShake(onShake) {
  try {
    if (!checkSensor(Accelerometer)) return null
    const sensor = new Accelerometer()
    const feed = createShake()
    const listener = () => {
      const { x, y, z } = sensor.getCurrent()
      if (feed(x, y, z, Date.now())) onShake()
    }
    sensor.onChange(listener)
    sensor.setFreqMode(FREQ_MODE_NORMAL)
    sensor.start()
    return {
      stop() {
        sensor.offChange(listener)
        sensor.stop()
      },
    }
  } catch (e) {
    return null
  }
}

// Swaps the result a few times, then shows the final one and vibrates.
// show(value, rolling) draws; next() makes a random value.
export function animate(next, show, done = () => {}) {
  let frame = 0
  show(next(), true)
  const timer = setInterval(() => {
    frame++
    if (frame < 8) {
      show(next(), true)
      return
    }
    clearInterval(timer)
    const value = next()
    show(value, false)
    buzz()
    done(value)
  }, 80)
  return () => clearInterval(timer)
}
