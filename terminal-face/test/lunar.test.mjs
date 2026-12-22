import test from 'node:test'
import assert from 'node:assert/strict'
import { solarToLunar } from '../utils/lunar.js'

const lunar = (d, m, y) => {
  const r = solarToLunar(d, m, y)
  return `${r.day}/${r.month}${r.leap ? 'n' : ''}/${r.year}`
}

test('Tet falls on the Vietnamese date, including years that differ from China', () => {
  assert.equal(lunar(17, 2, 2007), '1/1/2007') // China: 18 Feb
  assert.equal(lunar(2, 2, 2030), '1/1/2030') // China: 3 Feb
  assert.equal(lunar(29, 1, 2025), '1/1/2025')
  assert.equal(lunar(17, 2, 2026), '1/1/2026')
  assert.equal(lunar(6, 2, 2027), '1/1/2027')
})

test('leap months', () => {
  assert.equal(lunar(25, 7, 2025), '1/6n/2025')
  assert.equal(lunar(22, 3, 2023), '1/2n/2023')
})

test('matches the ICU Chinese calendar on nearly every day of 2024-2035', () => {
  const fmt = new Intl.DateTimeFormat('en-u-ca-chinese', { day: 'numeric', month: 'numeric', timeZone: 'UTC' })
  let total = 0
  let differ = 0
  for (let t = Date.UTC(2024, 0, 1); t < Date.UTC(2036, 0, 1); t += 864e5) {
    const date = new Date(t)
    const p = Object.fromEntries(fmt.formatToParts(date).map((x) => [x.type, x.value]))
    const r = solarToLunar(date.getUTCDate(), date.getUTCMonth() + 1, date.getUTCFullYear())
    total++
    if (parseInt(p.day) !== r.day || parseInt(p.month) !== r.month) differ++
  }
  // The one-hour offset moves a few month starts by a day.
  assert.ok(differ / total < 0.08, `${differ}/${total} days differ`)
})
