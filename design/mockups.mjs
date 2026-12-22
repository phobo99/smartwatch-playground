// Runs the real drawing code of an app against stubbed Zepp widgets, then draws those widgets:
//   node --no-warnings design/mockups.mjs <app> [output dir]     (macOS)
// Writes the widget preview into the app's assets. With an output dir, also a contact sheet.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'

const [app, out] = process.argv.slice(2)
const root = path.join(import.meta.dirname, '..', app)
const assets = path.join(root, 'assets/390x450-amazfit-bip-6')
const created = globalThis.mockupWidgets = []

if (!existsSync(path.join(root, 'tools/zos-stub.mjs'))) { // apps with their own stub keep it
  const names = 'new Proxy({}, { get: (_, key) => key })'
  const source = `export const widget = ${names}, align = ${names}, prop = ${names}, text_style = ${names}
    export const deleteWidget = () => {}
    export const createWidget = (type, options) => { globalThis.mockupWidgets.push({ ...options, type }) }`
  registerHooks({
    resolve: (id, context, next) =>
      (id === '@zos/ui' ? { url: `data:text/javascript,${encodeURIComponent(source)}`, shortCircuit: true } : next(id, context)),
  })
}

// <app>/tools/samples.mjs exports samples(): { name: draw operations of one screen } (sync or async).
// With `export const widgets = true` it returns finished widgets instead (apps that test through their pages).
// Mockups need every widget at once, not the first screen first.
globalThis.drawAtOnce = true
const mod = await import(path.join(root, 'tools/samples.mjs'))
const all = await mod.samples()
// SCREENS="name,name" keeps just those screens, in that order (for README images).
const pick = process.env.SCREENS && process.env.SCREENS.split(',')
const samples = pick ? Object.fromEntries(pick.map((name) => [name, all[name]]).filter(([, ops]) => ops)) : all
const draws = mod.widgets ? null : (await import(`${root}/utils/draw.js`)).createCanvas
const shots = Object.entries(samples).map(([name, ops]) => {
  if (!draws) return { name, widgets: ops }
  created.length = 0
  draws(() => {})(ops)
  return { name, widgets: [...created] }
}).map((shot) => {
  const bottom = Math.max(...shot.widgets.map((w) => w.y + (w.h || 0)))
  return { ...shot, h: bottom > 450 ? bottom : 450 }
})

const tmp = mkdtempSync(path.join(tmpdir(), 'mockups-'))
try {
  const jobs = []
  // The first screen called "widget" (or "widget running") becomes the preview of the swipe widget.
  const widget = shots.find(({ name }) => /^widget( running)?$/.test(name))
  if (widget && !pick) jobs.push({ file: path.join(assets, 'preview_en-US.png'), w: 390, h: 450, tiles: [{ x: 0, y: 0, ...widget }] })
  if (out) {
    const cols = Math.min(7, shots.length)
    const tiles = []
    let y = 0
    for (let i = 0; i < shots.length; i += cols) {
      const row = shots.slice(i, i + cols)
      row.forEach((shot, n) => tiles.push({ x: n * 410 + 10, y: y + 34, ...shot }))
      y += Math.max(...row.map(({ h }) => h)) + 44
    }
    jobs.push({ file: path.join(out, `${app}.png`), w: cols * 410 + 10, h: y, background: 0x55555c, tiles })
  }
  writeFileSync(path.join(tmp, 'jobs.json'), JSON.stringify(jobs))
  const args = ['-l', 'JavaScript', path.join(import.meta.dirname, 'draw.jxa.js'), assets, path.join(tmp, 'jobs.json')]
  console.log(execFileSync('osascript', args, { maxBuffer: 1e8 }).toString().trim() || `${app}: ${shots.length} screens, all text fits`)
  // The watch picks the preview by language; Vietnamese gets the same image.
  if (widget && !pick) copyFileSync(path.join(assets, 'preview_en-US.png'), path.join(assets, 'preview_vi-VN.png'))
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
