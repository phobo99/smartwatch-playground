// Every screen of the face for design/mockups.mjs, drawn from the real watchface code.
import { render, SAMPLE } from './render.mjs'
import { ACCENTS, COMPLICATIONS } from '../utils/layout.js'

export const widgets = true

const pick = (accent, a, b) => ({
  100: ACCENTS.find((x) => x.name === accent).id,
  101: COMPLICATIONS.find((c) => c.icon === a).id,
  102: COMPLICATIONS.find((c) => c.icon === b).id,
})

export function samples() {
  const busy = { ...SAMPLE, hour: '23', minute: '59', week: 7, day: 31, month: 12, steps: 1, status: ['CLOCK', 'DISTURB', 'DISCONNECT'],
    data: { ...SAMPLE.data, STEP: '12480', WEATHER_CURRENT: '-12', DISTANCE: '12.40' } }
  const empty = { ...SAMPLE, hour: '00', minute: '00', week: 1, steps: 0, status: [],
    data: { STEP: '0' } } // no data yet: the cards show "--"
  return {
    'aurora': render({ chosen: pick('aurora', 'heart', 'battery') }),
    'violet': render({ chosen: pick('violet', 'flame', 'temp') }),
    'sunset': render({ chosen: pick('sunset', 'sleep', 'spo2') }),
    'ice': render({ chosen: pick('ice', 'route', 'stand') }),
    'extremes': render({ chosen: pick('aurora', 'temp', 'route'), sample: busy, date: [25, 7, 2025] }),
    'no data': render({ chosen: pick('violet', 'stress', 'pai'), sample: empty, date: [1, 1, 2026] }),
    'aod aurora': render({ chosen: pick('aurora', 'heart', 'battery'), mode: 'aod' }),
    'aod sunset': render({ chosen: pick('sunset', 'heart', 'battery'), mode: 'aod', sample: busy }),
    'edit accent': render({ chosen: pick('aurora', 'heart', 'battery'), mode: 'edit', selected: 0 }),
    'edit card': render({ chosen: pick('violet', 'steps', 'battery'), mode: 'edit', selected: 1 }),
  }
}
