// Draws the operations from view.js and updates them in place when they change.
import { align, createWidget, deleteWidget, prop, text_style, widget } from '@zos/ui'
import { COLOR } from './view.js'

// Be Vietnam Pro
const MEDIUM = 'fonts/Medium.ttf'
const BOLD = 'fonts/Bold.ttf'

function optionsFor(op, onAction) {
  const { type, x, y, w, h } = op
  if (type === 'image') return { x, y, w, h, src: `${op.src}.png` }
  if (type === 'rect') return { x, y, w, h, color: op.color, radius: op.radius }
  if (type === 'arc') {
    return { x, y, w, h, radius: w / 2, start_angle: op.from, end_angle: op.to, color: op.color, line_width: op.line }
  }
  if (type === 'text') {
    return {
      x, y, w, h, text: op.text, color: op.color, text_size: op.size, font: op.bold ? BOLD : MEDIUM,
      align_h: { left: align.LEFT, center: align.CENTER_H, right: align.RIGHT }[op.align],
      align_v: op.wrap ? align.TOP : align.CENTER_V,
      text_style: op.wrap ? text_style.WRAP : text_style.ELLIPSIS,
    }
  }
  const click_func = () => onAction(op.action)
  // 'tap' is an invisible button on top of other widgets, so the whole area reacts.
  if (type === 'tap') return { x, y, w, h, normal_src: `${op.src}.png`, press_src: `${op.src}_press.png`, click_func }
  // tone: on (accent), good (green), bad (red), or the plain dark grey.
  const fill = { on: COLOR.accent, good: COLOR.good, bad: COLOR.red }[op.tone] || COLOR.track
  return {
    x, y, w, h, radius: Math.min(h / 2, 31), text: op.text, text_size: op.size || 23, font: BOLD,
    color: op.tone ? COLOR.ink : COLOR.main, normal_color: fill, press_color: COLOR.press, click_func,
  }
}

const TYPES = { image: 'IMG', rect: 'FILL_RECT', arc: 'ARC', text: 'TEXT', tap: 'BUTTON', button: 'BUTTON' }

const DEFER_OVER = 40 // widgets; smaller pages are drawn in one go
const FIRST_SCREEN = 450

export function createCanvas(onAction) {
  let drawn = []
  // Buttons are never updated in place, so any change to one means a full redraw.
  const isButton = (op) => op.type === 'tap' || op.type === 'button'
  const fits = (ops) => ops.length === drawn.length && ops.every((op, i) =>
    op.type === drawn[i].op.type && (!isButton(op) || JSON.stringify(op) === drawn[i].key))

  // Widgets below the first screen are made right after it is shown, so a page with several
  // swipe screens appears at once instead of after all of them are built.
  let later = null
  const make = (slot) => { slot.item = createWidget(widget[TYPES[slot.op.type]], optionsFor(slot.op, onAction)) }
  const finish = () => {
    if (!later) return
    clearTimeout(later.timer)
    later.slots.forEach(make)
    later = null
  }

  return (ops) => {
    finish()
    if (!fits(ops)) {
      drawn.forEach(({ item }) => deleteWidget(item))
      drawn = ops.map((op) => ({ op, key: JSON.stringify(op), item: null }))
      // Tests and mockups set globalThis.drawAtOnce to get every widget right away.
      const below = !globalThis.drawAtOnce && drawn.length > DEFER_OVER ? drawn.filter((s) => s.op.y >= FIRST_SCREEN) : []
      const skip = new Set(below)
      drawn.forEach((s) => { if (!skip.has(s)) make(s) })
      if (below.length) later = { slots: below, timer: setTimeout(finish, 0) }
      return
    }
    ops.forEach((op, i) => {
      const key = JSON.stringify(op)
      if (key === drawn[i].key) return
      drawn[i].item.setProperty(prop.MORE, optionsFor(op, onAction))
      drawn[i] = { op, key, item: drawn[i].item }
    })
  }
}
