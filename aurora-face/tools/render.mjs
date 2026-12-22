// Turns the widgets of the real face (run through tools/zos-stub.mjs) into plain
// images at sample values, the way the watch would draw them.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { build } from './zos-stub.mjs'
import { COMPLICATIONS } from '../utils/layout.js'

export const ASSETS = path.join(import.meta.dirname, '../assets/390x450-amazfit-bip-6')
const sizes = new Map()
export function pngSize(src) {
  if (!sizes.has(src)) {
    const b = readFileSync(path.join(ASSETS, src))
    sizes.set(src, { w: b.readUInt32BE(16), h: b.readUInt32BE(20) })
  }
  return sizes.get(src)
}

export const SAMPLE = {
  hour: '10', minute: '08', week: 2, day: 22, month: 12, steps: 0.62, status: ['CLOCK'],
  data: { ...Object.fromEntries(COMPLICATIONS.map((c) => [c.data, c.sample])), STEP: '8240' },
}

const img = (x, y, src) => ({ type: 'IMG', x, y, src })

function row(chars, x, y, align, w) {
  const width = chars.reduce((sum, src) => sum + pngSize(src).w, 0)
  let at = x + (align === 'CENTER_H' ? (w - width) / 2 : align === 'RIGHT' ? w - width : 0)
  return chars.map((src) => { const out = img(Math.round(at), y, src); at += pngSize(src).w; return out })
}

function textImg(w, sample) {
  const missing = w.TEXT === undefined && w.text === undefined && !sample.data[w.type]
  if (missing) return w.invalid_image ? row([w.invalid_image], w.x, w.y, w.align_h, w.w) : []
  const text = w.TEXT ?? w.text ?? (sample.data[w.type] || '') + (w.unit_en ? 'u' : '')
  const chars = [...text].map((c) => ({ '.': w.dot_image, '-': w.negative_image, u: w.unit_en }[c] || w.font_array[c]))
  return row(chars, w.x, w.y, w.align_h, w.w)
}

function expand(w, sample) {
  switch (w.kind) {
    case 'IMG': return [img(w.x, w.y, w.SRC ?? w.src)]
    case 'IMG_TIME': return [
      ...row([...sample.hour].map((d) => w.hour_array[d]), w.hour_startX, w.hour_startY),
      ...row([...sample.minute].map((d) => w.minute_array[d]), w.minute_startX, w.minute_startY),
    ]
    case 'IMG_DATE': return ['day', 'month'].flatMap((part) =>
      row([...String(sample[part]).padStart(2, '0')].map((d) => w[`${part}_en_array`][d]), w[`${part}_startX`], w[`${part}_startY`]))
    case 'IMG_WEEK': return [img(w.x, w.y, w.week_en[sample.week - 1])]
    case 'TEXT_IMG': return textImg(w, sample)
    case 'IMG_LEVEL': return [img(w.x, w.y, w.image_array[Math.round(sample.steps * (w.image_length - 1))])]
    case 'IMG_STATUS': return sample.status.includes(w.type) ? [img(w.x, w.y, w.src)] : []
    default: return []
  }
}

// mode: 'normal' | 'aod' | 'edit'. selected: index of the highlighted edit group.
export function render({ chosen, mode = 'normal', selected = 0, sample = SAMPLE, date } = {}) {
  const widgets = build({ chosen, date })
  const level = mode === 'aod' ? 'ONAL_AOD' : 'ONLY_NORMAL'
  const out = widgets.filter((w) => (w.show_level || 'ONLY_NORMAL') === level).flatMap((w) => expand(w, sample))
  if (mode !== 'edit') return out
  widgets.filter((w) => w.kind === 'WATCHFACE_EDIT_GROUP').forEach((g, i) => {
    const current = g.optional_types.find((o) => o.type === g.getProperty())
    out.push(img(g.x, g.y, current.preview), img(g.x, g.y, i === selected ? g.select_image : g.un_select_image))
    if (i === selected) {
      out.push(img(g.x + g.tips_x, g.y + g.tips_y, g.tips_BG), {
        type: 'TEXT', x: g.x + g.tips_x, y: g.y + g.tips_y, w: g.tips_width, h: pngSize(g.tips_BG).h,
        text: current.title_en, text_size: 20, color: 0xffffff, align_h: 'CENTER_H',
      })
    }
  })
  return out
}

// Flat images to one PNG (sharp from the Zeus CLI).
export function compose(sharp, images, w = 390, h = 450) {
  return sharp({ create: { width: w, height: h, channels: 4, background: '#000' } })
    .composite(images.filter((i) => i.type === 'IMG').map((i) => ({ input: path.join(ASSETS, i.src), left: i.x, top: i.y })))
    .png().toBuffer()
}
