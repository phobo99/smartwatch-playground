// Draws the operations from view.js and updates them in place when they change.
import { align, createWidget, deleteWidget, prop, text_style, widget } from '@zos/ui'
import { COLOR } from './view.js'

// Be Vietnam Pro: made for Vietnamese
const MEDIUM = 'fonts/Medium.ttf'
const BOLD = 'fonts/Bold.ttf'

function optionsFor(op) {
  const { type, x, y, w, h } = op
  if (type === 'image') return { x, y, w, h, src: `${op.src}.png` }
  if (type === 'rect') return { x, y, w, h, color: op.color, radius: op.radius }
  if (type === 'text') {
    return {
      x, y, w, h, text: op.text, color: op.color, text_size: op.size, font: op.bold ? BOLD : MEDIUM,
      align_h: { left: align.LEFT, center: align.CENTER_H, right: align.RIGHT }[op.align],
      align_v: op.wrap ? align.TOP : align.CENTER_V,
      text_style: op.wrap ? text_style.WRAP : text_style.ELLIPSIS,
    }
  }
  // 'tap' is an invisible button on top of a row or a day, so the whole area reacts.
  if (type === 'tap') return { x, y, w, h, normal_src: `tap_${op.src}.png`, press_src: `tap_${op.src}_press.png` }
  return {
    x, y, w, h, radius: Math.min(w, h) / 2, text: op.text, text_size: 22, font: BOLD, color: op.color,
    normal_color: COLOR.track, press_color: COLOR.press,
  }
}

const TYPES = { image: 'IMG', rect: 'FILL_RECT', text: 'TEXT', tap: 'BUTTON', button: 'BUTTON' }

const DEFER_OVER = 40 // new widgets; smaller changes are drawn in one go
const FIRST_SCREEN = 450

export function createCanvas(onAction) {
  const drawn = [] // { type, key, item, action }

  function create(op, slot) {
    const options = optionsFor(op)
    slot.type = op.type
    slot.key = JSON.stringify(options)
    slot.action = op.action
    // The action is looked up at tap time, so a new one needs no new widget.
    if (op.type === 'tap' || op.type === 'button') {
      options.click_func = () => { if (slot.action) onAction(slot.action) }
    }
    slot.item = createWidget(widget[TYPES[op.type]], options)
    return slot
  }

  function update(op, slot) {
    slot.action = op.action
    const options = optionsFor(op)
    const key = JSON.stringify(options)
    if (key === slot.key) return
    if (op.type !== 'tap' && op.type !== 'button') {
      slot.item.setProperty(prop.MORE, options)
      slot.key = key
    } else { // button looks cannot all be changed in place
      deleteWidget(slot.item)
      create(op, slot)
    }
  }

  // Widgets below the first screen are made right after it is shown, so a page with several
  // swipe screens appears at once instead of after all of them are built.
  let later = null
  const finish = () => {
    if (!later) return
    clearTimeout(later.timer)
    later.list.forEach(([op, slot]) => create(op, slot))
    later = null
  }

  return (ops) => {
    finish()
    // Widgets after the first one of another type are made again, which keeps the stacking order.
    let same = 0
    while (same < ops.length && same < drawn.length && ops[same].type === drawn[same].type) same++
    drawn.splice(same).forEach(({ item }) => deleteWidget(item))
    const fresh = []
    ops.forEach((op, i) => {
      if (i < same) update(op, drawn[i])
      else {
        const slot = { type: op.type }
        drawn.push(slot)
        fresh.push([op, slot])
      }
    })
    // Tests and mockups set globalThis.drawAtOnce to get every widget right away.
    const defer = !globalThis.drawAtOnce && fresh.length > DEFER_OVER
    fresh.forEach((pair) => { if (!defer || pair[0].y < FIRST_SCREEN) create(...pair) })
    const rest = defer ? fresh.filter(([op]) => op.y >= FIRST_SCREEN) : []
    if (rest.length) later = { list: rest, timer: setTimeout(finish, 0) }
  }
}
