// Images of the Aurora face. Run from the app folder (macOS):
//   node ../design/make-assets.mjs aurora-face
// Text is Be Vietnam Pro rendered by tools/text.jxa.js. Ends with the Always On check.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  ACCENTS, BIG, CARD, COMPLICATIONS, EDIT_ACCENT, LUNAR, LUNAR_TAP, RING, RING_DIGIT, RING_LABEL, RING_ICON,
  SMALL, STATUS, TIP, VALUE, WEEKDAYS,
} from '../utils/layout.js'

// Text is drawn into images, so the font files are not needed on the watch.
export const fonts = false
export const theme = ACCENTS[0]

const WHITE = '#ffffff'
const GREY = '#9a9aa2'
const DIM = '#8a8a90'
const line = (body) => `<g fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</g>`
// 24x24 line icons; the stroke colour is set when drawn.
const ICONS = {
  heart: line('<path d="M12 20.5S3.5 15.6 3.5 9.3A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.5 2.5c0 6.3-8.5 11.2-8.5 11.2z"/>'),
  steps: line('<path d="M8.5 3c2 0 3 2.2 3 4.6 0 2.4-1 4.4-3 4.4s-3-2-3-4.4C5.5 5.2 6.5 3 8.5 3zM6 15h5v2.5a2.5 2.5 0 0 1-5 0zM15.5 7c2 0 3 2.2 3 4.6 0 2.4-1 4.4-3 4.4s-3-2-3-4.4c0-2.4 1-4.6 3-4.6zM13 19h5v.5a2.5 2.5 0 0 1-5 0z"/>'),
  battery: line('<rect x="2.5" y="7" width="17" height="10" rx="2.5"/><path d="M22 10.5v3M6 10.5v3M9.5 10.5v3M13 10.5v3"/>'),
  flame: line('<path d="M12 21.5c4 0 7-2.8 7-6.8 0-4.4-3.6-6.6-4.4-11.2-2.6 1.8-4.1 4.3-4.1 7-1.3-.6-2-1.8-2.2-3.1C6.5 9 5 11.6 5 14.7c0 4 3 6.8 7 6.8z"/>'),
  temp: line('<path d="M14.5 14.5V5a2.5 2.5 0 0 0-5 0v9.5a4.5 4.5 0 1 0 5 0zM12 17.5v-6"/>'),
  sleep: line('<path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z"/>'),
  spo2: line('<path d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z"/><path d="M9 15a3 3 0 0 0 3 3"/>'),
  stress: line('<path d="M2.5 12h4l2.5-6 4 12 2.5-6h6"/>'),
  route: line('<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H16a3.5 3.5 0 0 0 0-7H8a3.5 3.5 0 0 1 0-7h7.5"/>'),
  pai: line('<path d="M13 2.5L4.5 13.5H12l-1 8 8.5-11H12z"/>'),
  stand: line('<circle cx="12" cy="4.5" r="2"/><path d="M12 8v7M12 15l-3 6.5M12 15l3 6.5M7 11l5-3 5 3"/>'),
  bt: line('<path d="M7 7l10 10-5 4.5V2.5L17 7 7 17M3 3l18 18"/>'),
  dnd: line('<path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z"/>'),
  alarm: line('<circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.5 2M3.5 5.5l3-3M20.5 5.5l-3-3"/>'),
}
const ICON_SIZE = CARD.iconSize
const UNITS = { heart: ' bpm', battery: '%', flame: ' kcal', temp: '°', spo2: '%', route: ' km', pai: ' PAI', stand: '/12' }

export default async function (dir, _theme, kit) {
  const { sharp, svg, paint, rgb, mix, clamp, glow, moon } = kit
  const at = (name) => path.join(dir, name)
  const dirs = ['big', 'aod', 'small', 'aod_small', 'aod_week', 'value', 'unit', 'ring', 'label', 'status', 'tap', 'edit', 'moon']
  for (const a of ACCENTS) dirs.push(...['min', 'aod_min', 'week', 'ring', 'icon', 'edit'].map((d) => `${a.name}/${d}`))
  for (const d of dirs) mkdirSync(at(d), { recursive: true })

  // 1. Text, in one macOS call.
  const jobs = []
  const text = (name, t, font, size, color, w, h, more = {}) => jobs.push({ file: at(name), text: t, font, size, color, w, h, ...more })
  const digitSet = (set, font, { size, w, h }, color, more) => {
    for (let i = 0; i < 10; i++) text(`${set}/${i}.png`, String(i), font, size, color, w, h, { align: 'center', ...more })
  }
  digitSet('big', 'Bold', BIG, WHITE)
  digitSet('aod', 'Medium', BIG, DIM)
  text('big/colon.png', ':', 'Bold', BIG.size, '#6c6c74', BIG.colon, BIG.h, { align: 'center' })
  text('aod/colon.png', ':', 'Medium', BIG.size, '#55555c', BIG.colon, BIG.h, { align: 'center' })
  digitSet('small', 'Medium', SMALL, WHITE)
  digitSet('aod_small', 'Medium', SMALL, DIM)
  text('small/slash.png', '/', 'Medium', SMALL.size, GREY, SMALL.slash, SMALL.h, { align: 'center' })
  text('aod_small/slash.png', '/', 'Medium', SMALL.size, '#5c5c62', SMALL.slash, SMALL.h, { align: 'center' })
  WEEKDAYS.forEach((d, i) => text(`aod_week/${i + 1}.png`, d, 'Medium', SMALL.size, DIM, 124, SMALL.h, { align: 'right' }))
  text('label/lunar.png', 'ÂL', 'Medium', SMALL.size, GREY, LUNAR.labelW, SMALL.h)
  text('label/leap.png', ' N', 'Medium', SMALL.size, GREY, undefined, SMALL.h)
  text('label/steps.png', 'bước', 'Medium', 16, GREY, RING_LABEL.w, RING_LABEL.h, { align: 'center' })
  // Units share the baseline of the value digits.
  const valueBase = (VALUE.h + VALUE.size * 0.74) / 2
  digitSet('value', 'Bold', VALUE, WHITE)
  text('value/dot.png', '.', 'Bold', VALUE.size, WHITE, VALUE.dot, VALUE.h, { align: 'center' })
  text('value/colon.png', ':', 'Bold', VALUE.size, WHITE, VALUE.dot, VALUE.h, { align: 'center' })
  text('value/minus.png', '-', 'Bold', VALUE.size, WHITE, undefined, VALUE.h, { align: 'center' })
  text('value/none.png', '--', 'Bold', VALUE.size, GREY, undefined, VALUE.h, { align: 'center' })
  for (const [icon, unit] of Object.entries(UNITS)) text(`unit/${icon}.png`, unit, 'Medium', unit === '°' ? VALUE.size : 18, GREY, undefined, VALUE.h, { base: valueBase })
  text('unit/mi.png', ' mi', 'Medium', 18, GREY, undefined, VALUE.h, { base: valueBase })
  digitSet('ring', 'Bold', RING_DIGIT, WHITE)
  text('ring/none.png', '--', 'Bold', RING_DIGIT.size, GREY, undefined, RING_DIGIT.h, { align: 'center' })
  for (const a of ACCENTS) {
    digitSet(`${a.name}/min`, 'Bold', BIG, WHITE, { gradient: [a.from, a.to] })
    digitSet(`${a.name}/aod_min`, 'Medium', BIG, `#${mix(rgb(a.to), [0, 0, 0], 0.42).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`)
    WEEKDAYS.forEach((d, i) => text(`${a.name}/week/${i + 1}.png`, d, 'Medium', SMALL.size, a.from, 124, SMALL.h, { align: 'right' }))
  }
  const tmp = mkdtempSync(path.join(tmpdir(), 'aurora-face-'))
  try {
    writeFileSync(path.join(tmp, 'jobs.json'), JSON.stringify(jobs))
    const warn = execFileSync('osascript', ['-l', 'JavaScript', path.join(import.meta.dirname, 'text.jxa.js'),
      path.join(import.meta.dirname, '../../design/fonts'), path.join(tmp, 'jobs.json')]).toString().trim()
    if (warn) throw new Error(warn)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
  // Vertical gradient inside the glyphs of the minutes.
  await Promise.all(jobs.filter((j) => j.gradient).map(async (j) => {
    const [from, to] = j.gradient.map(rgb)
    const data = Buffer.alloc(j.w * j.h * 4)
    for (let y = 0; y < j.h; y++) {
      const c = mix(from, to, clamp((y - 12) / (j.h - 24)))
      for (let x = 0; x < j.w; x++) data.set([...c.map(Math.round), 255], (y * j.w + x) * 4)
    }
    const glyph = await sharp(j.file).toBuffer()
    const out = await sharp(data, { raw: { width: j.w, height: j.h, channels: 4 } }).composite([{ input: glyph, blend: 'dest-in' }]).png().toBuffer()
    writeFileSync(j.file, out)
  }))

  // 2. Shapes.
  const icon = (file, name, size, color) => svg(file, size, size, `<g transform="scale(${size / 24})" stroke="${color}">${ICONS[name]}</g>`)
  const frame = (file, { w, h }, r, color, dash = '') => svg(file, w, h,
    `<rect x="1.5" y="1.5" width="${w - 3}" height="${h - 3}" rx="${r}" fill="none" stroke="${color}" stroke-width="3" ${dash}/>`)
  // Gradient arc from the top, clockwise, with round ends. fraction 0 draws nothing.
  const arc = (file, fraction, from, to) => paint(file, RING.size, RING.size, (x, y) => {
    const c = RING.size / 2
    const mid = c - RING.width / 2
    const [dx, dy] = [x - c, y - c]
    const t = ((Math.atan2(dx, -dy) / (2 * Math.PI)) + 1) % 1
    const band = clamp(RING.width / 2 - Math.abs(Math.hypot(dx, dy) - mid) + 0.5)
    const end = 2 * Math.PI * fraction
    const capDist = (a) => Math.hypot(x - (c + mid * Math.sin(a)), y - (c - mid * Math.cos(a)))
    const caps = fraction > 0 ? clamp(RING.width / 2 - Math.min(capDist(0), capDist(end)) + 0.5) : 0
    const alpha = Math.max(t <= fraction ? band : 0, caps)
    return [...mix(rgb(from), rgb(to), Math.min(t, fraction)), alpha]
  })
  const blank = (name, w, h) => svg(at(name), w, h, '')
  await Promise.all([
    svg(at('card.png'), CARD.w, CARD.h, `<rect width="${CARD.w}" height="${CARD.h}" rx="${CARD.radius}" fill="#17171b"/>`),
    paint(at('ring/track.png'), RING.size, RING.size, (x, y) => {
      const r = Math.hypot(x - RING.size / 2, y - RING.size / 2)
      return [42, 42, 48, clamp(RING.width / 2 - Math.abs(r - (RING.size - RING.width) / 2) + 0.5)]
    }),
    ...STATUS.map((s) => icon(at(`status/${s.name}.png`), s.name, s.size, s.name === 'bt' ? '#ff5a5f' : GREY)),
    blank('tap/card.png', CARD.w, CARD.h),
    blank('tap/lunar.png', LUNAR_TAP.w, LUNAR_TAP.h),
    blank('tap/ring.png', RING.size, RING.size),
    frame(at('edit/accent_on.png'), EDIT_ACCENT, 24, '#ffffff'),
    frame(at('edit/accent_off.png'), EDIT_ACCENT, 24, '#55555c', 'stroke-dasharray="8 8"'),
    frame(at('edit/card_on.png'), CARD, CARD.radius, '#ffffff'),
    frame(at('edit/card_off.png'), CARD, CARD.radius, '#55555c', 'stroke-dasharray="8 8"'),
    svg(at('edit/tip.png'), TIP.w, TIP.h, `<rect width="${TIP.w}" height="${TIP.h}" rx="${TIP.h / 2}" fill="#2a2a30"/>`),
    ...Array.from({ length: 30 }, (_, i) => moon(at(`moon/${i + 1}.png`), LUNAR.moonSize, i + 1)),
    ...ACCENTS.flatMap((a) => [
      glow(at(`${a.name}/glow.png`), a.glow),
      ...Array.from({ length: RING.levels }, (_, i) => arc(at(`${a.name}/ring/${i}.png`), i / (RING.levels - 1), a.from, a.to)),
      ...Object.keys(ICONS).slice(0, 11).map((n) => icon(at(`${a.name}/icon/${n}.png`), n, ICON_SIZE, a.to)),
    ]),
  ])
  if (RING_ICON.size !== ICON_SIZE) throw new Error('RING_ICON.size must match the icon size')

  // 3. Edit previews, cut from the real face.
  const { render, compose } = await import('./render.mjs')
  for (const a of ACCENTS) {
    const face = await compose(sharp, render({ chosen: { 100: a.id } }))
    const { x, y, w, h } = EDIT_ACCENT
    await sharp(face).extract({ left: x, top: y, width: w, height: h }).toFile(at(`${a.name}/edit/time.png`))
    for (const c of COMPLICATIONS) {
      const shot = await compose(sharp, render({ chosen: { 100: a.id, 101: c.id } }))
      await sharp(shot).extract({ left: CARD.x, top: 290, width: CARD.w, height: CARD.h }).toFile(at(`${a.name}/edit/${c.icon}.png`))
    }
  }

  // 4. Preview icon and the Always On budget (under 10% of the pixels lit).
  const normal = await compose(sharp, render({ chosen: { 100: ACCENTS[0].id } }))
  await sharp(normal).resize(266, 307, { fit: 'fill' }).png().toFile(at('icon.png'))
  for (const a of ACCENTS) {
    const px = await sharp(await compose(sharp, render({ chosen: { 100: a.id }, mode: 'aod' }))).removeAlpha().raw().toBuffer()
    let lit = 0
    for (let i = 0; i < px.length; i += 3) if (px[i] + px[i + 1] + px[i + 2] > 30) lit++
    const percent = (lit / (390 * 450)) * 100
    console.log(`${a.name}: Always On lights ${percent.toFixed(1)}% of the screen`)
    if (percent > 10) throw new Error(`${a.name}: Always On lights ${percent.toFixed(1)}%, the limit is 10%`)
  }
}
