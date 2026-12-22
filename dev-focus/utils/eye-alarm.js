// The one 20-20-20 alarm. Set by the app, and by the eye service for the next reminder.
import { REPEAT_ONCE, set } from '@zos/alarm'

export const EYE_SERVICE = 'app-service/eye'

// time in ms. Returns the alarm id, 0 if the watch refused it.
export function setEyeAlarm(time) {
  const seconds = Math.ceil(time / 1000)
  return set({ url: EYE_SERVICE, time: seconds, param: `eye,${seconds}`, repeat_type: REPEAT_ONCE, store: true })
}

// The time the alarm with this param was meant for, in ms.
export const eyeParamTime = (param) => Number(String(param).split(',')[1]) * 1000 || 0
