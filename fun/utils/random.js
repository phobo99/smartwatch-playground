// Random pickers. `rand` returns a number in [0, 1) like Math.random, so tests can fix it.

export const DISHES = [
  'Phở', 'Bún chả', 'Cơm tấm', 'Bánh mì', 'Bún bò', 'Mì Quảng', 'Cơm văn phòng', 'Lẩu',
  'Bún riêu', 'Hủ tiếu', 'Bánh cuốn', 'Cơm gà', 'Bún đậu', 'Miến gà', 'Xôi', 'Bánh xèo',
]
export const LIMITS = { people: { min: 2, max: 8 }, dice: { min: 1, max: 3 } }
export const RANGE_MAX = 9999
export const KINDS = ['people', 'coin', 'dice', 'number']

const pick = (n, rand) => Math.min(n - 1, Math.floor(rand() * n))

export const activeDishes = (off) => DISHES.filter((d) => !off.includes(d))

// Never the same dish twice in a row when there is a choice.
export function pickDish(off, last, rand) {
  const list = activeDishes(off)
  if (!list.length) return null
  const choices = list.length > 1 ? list.filter((d) => d !== last) : list
  return choices[pick(choices.length, rand)]
}

// The last dish that is on cannot be turned off.
export function toggleDish(off, name) {
  if (off.includes(name)) return off.filter((d) => d !== name)
  return activeDishes(off).length > 1 ? [...off, name] : off
}

// Values of the "to" stepper: fine steps for small numbers, bigger ones later.
export function stepTo(value, by) {
  const size = (v) => (v < 10 ? 1 : v < 50 ? 5 : v < 100 ? 10 : v < 1000 ? 100 : 1000)
  if (by > 0) return Math.min(RANGE_MAX, (Math.floor(value / size(value)) + 1) * size(value))
  const down = value - 1
  return Math.max(0, Math.floor(down / size(down)) * size(down))
}

export function stepRange(range, key, by) {
  if (key === 'from') {
    const from = Math.max(0, Math.min(range.to - 1, range.from + by))
    return { ...range, from }
  }
  const to = stepTo(range.to, by)
  return { ...range, to: Math.max(range.from + 1, to) }
}

export function stepCount(cfg, key, by) {
  const { min, max } = LIMITS[key]
  return { ...cfg, [key]: Math.max(min, Math.min(max, cfg[key] + by)) }
}

// One result: people -> person number, coin -> 'heads' | 'tails', dice -> [faces], number -> n.
export function roll(kind, cfg, rand) {
  if (kind === 'people') return pick(cfg.people, rand) + 1
  if (kind === 'coin') return rand() < 0.5 ? 'heads' : 'tails'
  if (kind === 'dice') return Array.from({ length: cfg.dice }, () => pick(6, rand) + 1)
  return cfg.range.from + pick(cfg.range.to - cfg.range.from + 1, rand)
}

// Sends one sign per spike away from the resting value (gravity, whatever the unit).
// Two spikes close together make a shake; then it rests for a moment.
export function createShake({ ratio = 0.9, within = 700, rest = 1500 } = {}) {
  let base = 0
  let spike = -Infinity
  let quiet = -Infinity
  let above = false
  return (x, y, z, now) => {
    const size = Math.sqrt(x * x + y * y + z * z)
    if (!base) { base = size; return false }
    const strong = Math.abs(size - base) > ratio * base
    if (!strong) base += (size - base) * 0.1
    const rising = strong && !above
    above = strong
    if (!rising || now < quiet) return false
    if (now - spike <= within) {
      spike = -Infinity
      quiet = now + rest
      return true
    }
    spike = now
    return false
  }
}
