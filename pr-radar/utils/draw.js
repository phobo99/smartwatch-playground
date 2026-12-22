// Draws the operations from view.js and updates them when they change.
import { align, createWidget, deleteWidget, prop, text_style, widget } from '@zos/ui'
import { COLOR } from './view.js'

const fontFor = (bold) => `fonts/${bold ? 'Bold' : 'Medium'}.ttf` // Be Vietnam Pro
const TYPES = { image: 'IMG', text: 'TEXT', rect: 'FILL_RECT', button: 'BUTTON', tap: 'BUTTON', qr: 'QRCODE' }

function optionsFor(op, onAction) {
  const { type, x, y, w, h, text, color, size } = op
  if (type === 'image') return { x, y, w, h, src: `${op.src}.png` }
  if (type === 'rect') return { x, y, w, h, color, radius: op.radius }
  if (type === 'qr') {
    const m = op.margin // white border that scanners need
    return {
      content: text, x: x + m, y: y + m, w: w - 2 * m, h: h - 2 * m, bg_x: x, bg_y: y, bg_w: w, bg_h: h, bg_radius: 12,
    }
  }
  if (type === 'text') {
    const options = {
      x, y, w, h, text, color, text_size: size,
      align_h: { left: align.LEFT, center: align.CENTER_H, right: align.RIGHT }[op.align],
      align_v: align.CENTER_V,
      text_style: text_style.ELLIPSIS,
    }
    // The font has no CJK or emoji, so such text uses the system font.
    if (!/[\u2e80-\uffff]/.test(text)) options.font = fontFor(op.bold)
    return options
  }
  // Runs after the click handler, because a button must not be deleted inside its own handler.
  const click_func = () => setTimeout(() => onAction(op.action), 0)
  // 'tap' is an invisible button on top of a row, so the whole row reacts.
  if (type === 'tap') return { x, y, w, h, normal_src: `${op.src}.png`, press_src: `${op.src}_press.png`, click_func }
  return {
    x, y, w, h, text, color, text_size: size, font: fontFor(true), radius: Math.min(h / 2, 24),
    normal_color: op.on ? COLOR.accent : COLOR.button, press_color: COLOR.press, click_func,
  }
}

const usesSystemFont = (op) => op.type === 'text' && /[\u2e80-\uffff]/.test(op.text)

export function createCanvas(onAction) {
  let drawn = []
  const create = (op) => ({ op, key: JSON.stringify(op), item: createWidget(widget[TYPES[op.type]], optionsFor(op, onAction)) })

  return (ops) => {
    // A different layout is drawn again from the first difference, which keeps the stacking order.
    let same = 0
    while (same < ops.length && same < drawn.length && ops[same].type === drawn[same].op.type) same++
    drawn.splice(same).forEach(({ item }) => deleteWidget(item))

    for (let i = 0; i < same; i++) {
      const op = ops[i]
      if (JSON.stringify(op) === drawn[i].key) continue
      const movable = op.type === 'rect' || (op.type === 'text' && usesSystemFont(op) === usesSystemFont(drawn[i].op))
      if (movable) {
        drawn[i].item.setProperty(prop.MORE, optionsFor(op, onAction))
        drawn[i] = { op, key: JSON.stringify(op), item: drawn[i].item }
      } else {
        deleteWidget(drawn[i].item)
        drawn[i] = create(op)
      }
    }
    for (let i = same; i < ops.length; i++) drawn.push(create(ops[i]))
  }
}
