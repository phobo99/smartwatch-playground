// One example of every screen and state, built by the real view code. Used by design/mockups.mjs.
import { homeOps, pages, widgets } from '../test/states.mjs'

const SHOWN = /^(loaded|crowded|first|none|news|no_token|network\+data|one_list) /

export function samples() {
  const screens = Object.entries(homeOps).flatMap(([name, ops]) => {
    const count = Math.floor(Math.max(...ops.map((op) => op.y)) / 450) + 1
    return Array.from({ length: count }, (_, i) =>
      [`${name} ${i + 1}`, ops.filter((op) => Math.floor(op.y / 450) === i).map((op) => ({ ...op, y: op.y - i * 450 }))])
  }).filter(([name]) => SHOWN.test(name))
  return { ...Object.fromEntries(screens), ...widgets, ...pages }
}
