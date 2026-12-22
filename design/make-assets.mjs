// Draws the shared images of each app (glow, launcher icon, tap overlays...) and copies the font:
//   node design/make-assets.mjs [app]            (macOS; uses the copy of sharp inside the global Zeus CLI)
// An app outside THEMES brings <app>/tools/assets.mjs:
//   export const theme = { from, to, glow }      // '#rrggbb'
//   export default async (dir, theme, kit) => {}  // kit: the helpers exported below
// Mockups and widget previews come from design/mockups.mjs.
import { execSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { ICONS, THEMES } from './theme.mjs'

const sharp = createRequire(path.join(execSync('npm root -g').toString().trim(), '@zeppos/zeus-cli/package.json'))('sharp')
const here = import.meta.dirname
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
// Repeatable noise in [0, 1).
export const noise = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n) }

// pixel(x, y) returns [r, g, b, a] with a in [0, 1].
export function paint(file, w, h, pixel) {
  const data = Buffer.alloc(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, g, b, a = 1] = pixel(x + 0.5, y + 0.5)
    data.set([r, g, b, a * 255].map((v) => clamp(Math.round(v), 0, 255)), (y * w + x) * 4)
  }
  return sharp(data, { raw: { width: w, height: h, channels: 4 } }).png().toFile(file)
}
export const svg = (file, w, h, body) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`)).png().toFile(file)

// Soft light from the top. The noise hides colour steps.
export const glow = (file, hex) => paint(file, 390, 230, (x, y) => {
  const d = Math.hypot((x - 195) / 300, (y + 70) / 290)
  const level = clamp(1 - d) ** 1.6 * 0.55
  return rgb(hex).map((v) => v * level + (level > 0.004 ? noise(x, y) - 0.5 : 0) * 2)
})

// Full gradient ring, starting at the top and running clockwise.
export const ring = (file, size, width, from, to) => paint(file, size, size, (x, y) => {
  const [dx, dy] = [x - size / 2, y - size / 2]
  const r = Math.hypot(dx, dy)
  const edge = Math.min(clamp(size / 2 - r + 0.5), clamp(r - (size / 2 - width) + 0.5))
  const t = ((Math.atan2(dx, -dy) / (2 * Math.PI)) + 1) % 1
  return [...mix(rgb(from), rgb(to), t), edge]
})

export const tap = (dir, name, w, h, radius) => Promise.all([
  svg(`${dir}/${name}.png`, w, h, ''),
  svg(`${dir}/${name}_press.png`, w, h, `<rect width="${w}" height="${h}" rx="${radius}" fill="#fff" fill-opacity="0.14"/>`),
])

export const icon = (file, name, size, color) =>
  svg(file, size, size, `<g transform="scale(${size / 24})" stroke="${color}">${ICONS[name]}</g>`)

export const launcher = (file, name, { from, to }) => svg(file, 248, 248,
  `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>
  <circle cx="124" cy="124" r="124" fill="url(#g)"/><g transform="translate(58 58) scale(5.5)" stroke="#fff">${ICONS[name]}</g>`)

// Dark plains and craters of the moon: [x, y, radius, depth] on a unit disc.
const SPOTS = [
  [-0.35, -0.35, 0.36, 0.20], [0.15, -0.42, 0.24, 0.17], [0.38, -0.12, 0.22, 0.18], [-0.52, 0.08, 0.30, 0.15],
  [-0.12, 0.30, 0.20, 0.10], [0.62, 0.12, 0.13, 0.14], [0.30, 0.52, 0.12, 0.08], [-0.20, 0.68, 0.10, -0.12], [0.05, 0.02, 0.10, 0.08],
]
export const moon = (file, size, day) => paint(file, size, size, (px, py) => {
  const R = size / 2 - 2
  const [x, y] = [(px - size / 2) / R, (py - size / 2) / R]
  const r = Math.hypot(x, y)
  const alpha = clamp((1 - r) * R + 0.5)
  if (!alpha) return [0, 0, 0, 0]
  const z = Math.sqrt(Math.max(0, 1 - r * r))
  // New moon on day 1, full on day 15-16. The lit side is on the right while it grows.
  const phase = ((day - 1) / 29.53) * 2 * Math.PI
  const light = x * Math.sin(phase) - z * Math.cos(phase)
  let tone = 1 + (noise(Math.floor(px), Math.floor(py)) - 0.5) * 0.04
  for (const [sx, sy, sr, depth] of SPOTS) tone -= depth * clamp((sr - Math.hypot(x - sx, y - sy)) / (sr * 0.45))
  const lit = clamp(light * 5 + 0.35) * (0.72 + 0.28 * z)
  const level = 0.13 + 0.87 * lit
  return [255 * tone * level, 236 * tone * level, 196 * tone * (level + 0.02), alpha]
})

const EXTRA = {
  'dev-focus': (dir, t) => [
    ring(`${dir}/ring_work.png`, 278, 18, t.from, t.to), ring(`${dir}/ring_rest.png`, 278, 18, '#2fd6c3', '#7ef29a'),
    tap(dir, 'tap_col', 45, 190, 14), tap(dir, 'tap_tile', 155, 144, 26), tap(dir, 'tap_full', 390, 292, 0),
    ...['timer', 'target', 'repeat', 'vibrate'].map((n) => icon(`${dir}/ic_${n}.png`, n, 40, t.to)),
    launcher(`${dir}/icon.png`, 'timer', t),
  ],
  'lunar-calendar': (dir, t) => [
    ...Array.from({ length: 30 }, (_, i) => moon(`${dir}/moon/${i + 1}.png`, 100, i + 1)),
    tap(dir, 'tap_row', 340, 62, 20), tap(dir, 'tap_cell', 52, 60, 14), tap(dir, 'tap_tile', 155, 134, 26), tap(dir, 'tap_full', 390, 450, 86),
    ...['calendar', 'swap', 'heart', 'bell'].map((n) => icon(`${dir}/ic_${n}.png`, n, 40, t.to)),
    launcher(`${dir}/icon.png`, 'calendar', t),
  ],
  'pr-radar': (dir, t) => [
    tap(dir, 'tap', 340, 84, 20), tap(dir, 'tap_big', 340, 128, 20), tap(dir, 'tap_full', 390, 450, 86),
    launcher(`${dir}/icon.png`, 'pr', t),
  ],
  'claude-monitor': (dir, t) => [
    ring(`${dir}/ring_five.png`, 236, 20, t.from, t.to), ring(`${dir}/ring_week.png`, 184, 20, '#c9b6ff', '#7d6bff'),
    ring(`${dir}/ring_five_red.png`, 236, 20, '#ff8a7a', '#ff3b4e'), ring(`${dir}/ring_week_red.png`, 184, 20, '#ff8a7a', '#ff3b4e'),
    tap(dir, 'tap', 340, 84, 20), tap(dir, 'tap_full', 390, 450, 86),
    launcher(`${dir}/icon.png`, 'spark', t),
  ],
}

export { ICONS, sharp }

async function build(app) {
  const dir = path.join(here, '..', app, 'assets/390x450-amazfit-bip-6')
  const own = existsSync(path.join(here, '..', app, 'tools/assets.mjs'))
    ? await import(path.join(here, '..', app, 'tools/assets.mjs')) : null
  const theme = THEMES[app] || own.theme
  // Watch faces draw text into images and set `export const fonts = false`.
  const fonts = !own || own.fonts !== false
  for (const sub of [...(fonts ? ['fonts'] : []), ...(app === 'lunar-calendar' ? ['moon'] : [])]) mkdirSync(path.join(dir, sub), { recursive: true })
  if (fonts) for (const f of ['Medium.ttf', 'Bold.ttf', 'OFL.txt']) copyFileSync(path.join(here, 'fonts', f), path.join(dir, 'fonts', f))
  const kit = { rgb, mix, clamp, noise, paint, svg, glow, ring, tap, icon, launcher, moon, sharp, ICONS }
  await Promise.all([glow(`${dir}/glow.png`, theme.glow), ...(EXTRA[app] ? EXTRA[app](dir, theme) : []), own && own.default(dir, theme, kit)])
  console.log(`${app}: assets written`)
}

if (process.argv[1] === import.meta.filename) {
  for (const app of process.argv[2] ? [process.argv[2]] : Object.keys(THEMES)) await build(app)
}
