// Reads today's numbers from the watch. Anything missing or refused becomes null.
import { HeartRate, Sleep, Stand, Step } from '@zos/sensor'

const safe = (fn) => {
  try {
    const v = fn()
    return typeof v === 'number' && isFinite(v) && v > 0 ? v : null
  } catch (e) {
    return null
  }
}

let sensors = null
function open() {
  if (sensors) return sensors
  const make = (Type) => { try { return new Type() } catch (e) { return null } }
  sensors = { step: make(Step), sleep: make(Sleep), stand: make(Stand), heart: make(HeartRate) }
  // The system refreshes sleep every 30 minutes; ask for fresh data once.
  try { if (sensors.sleep) sensors.sleep.updateInfo() } catch (e) { /* not supported */ }
  return sensors
}

export function readSensors() {
  const { step, sleep, stand, heart } = open()
  return {
    steps: (step && safe(() => step.getCurrent())) || 0,
    goal: step && safe(() => step.getTarget()),
    // Last night's sleep in minutes.
    sleep: sleep && safe(() => sleep.getInfo().totalTime),
    // Stand gives 0 both for "none yet" and "not measured", so 0 counts as a value only with a goal.
    stand: stand && (safe(() => stand.getTarget()) ? safe(() => stand.getCurrent()) || 0 : null),
    standGoal: stand && safe(() => stand.getTarget()),
    rest: heart && safe(() => heart.getResting()),
  }
}
