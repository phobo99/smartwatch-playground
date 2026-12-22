// Runs the real watch face against stubbed Zepp modules (tools/zos-stub.mjs).
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { build, launched } from '../tools/zos-stub.mjs'
import { render, pngSize } from '../tools/render.mjs'
import { ACCENTS, COMPLICATIONS, SCREEN, SLOTS, lunarText } from '../utils/layout.js'

const assets = new URL('../assets/390x450-amazfit-bip-6/', import.meta.url)
const of = (widgets, kind) => widgets.filter((w) => w.kind === kind)
const pngs = (value) => {
  const files = new Set()
  JSON.stringify(value, (k, v) => {
    if (typeof v === 'string' && v.endsWith('.png')) files.add(v)
    return v
  })
  return files
}
const choose = (accent, a, b) => ({ 100: accent.id, 101: a.id, 102: b.id })

// Inside the rounded screen: every corner point of the box.
function inside({ x, y, w, h }) {
  const r = SCREEN.radius
  return [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].every(([px, py]) => {
    if (px < 0 || py < 0 || px > SCREEN.w || py > SCREEN.h) return false
    const cx = Math.min(Math.max(px, r), SCREEN.w - r)
    const cy = Math.min(Math.max(py, r), SCREEN.h - r)
    return Math.hypot(px - cx, py - cy) <= r + 0.5
  })
}

test('every accent and every complication uses images that exist', () => {
  for (const accent of ACCENTS) {
    for (let i = 0; i < COMPLICATIONS.length; i++) {
      const widgets = build({ chosen: choose(accent, COMPLICATIONS[i], COMPLICATIONS[(i + 1) % COMPLICATIONS.length]) })
      for (const f of pngs(widgets)) assert.ok(existsSync(new URL(f, assets)), f)
      assert.deepEqual(of(widgets, 'IMG_CLICK').map((w) => w.type),
        [COMPLICATIONS[i].data, COMPLICATIONS[(i + 1) % COMPLICATIONS.length].data])
    }
  }
  for (let day = 1; day <= 30; day++) assert.ok(existsSync(new URL(`moon/${day}.png`, assets)))
})

test('steps ring is a gradient IMG_LEVEL bound to STEP', () => {
  const ring = of(build(), 'IMG_LEVEL')[0]
  assert.equal(ring.type, 'STEP')
  assert.equal(ring.image_array.length, ring.image_length)
  assert.ok(ring.image_array[0].startsWith('aurora/ring/'))
})

test('unknown saved choices fall back to the defaults', () => {
  const widgets = build({ chosen: { 100: 1, 101: 2, 102: 3 } })
  assert.ok(of(widgets, 'IMG_TIME')[0].minute_array[0].startsWith('aurora/'))
  assert.deepEqual(of(widgets, 'IMG_CLICK').map((w) => w.type), ['HEART', 'BATTERY'])
})

test('the clock survives when every extra is unsupported', () => {
  const widgets = build({ broken: ['WATCHFACE_EDIT_GROUP', 'TEXT_IMG', 'IMG_LEVEL', 'IMG_CLICK', 'IMG_STATUS', 'BUTTON', 'WIDGET_DELEGATE'] })
  assert.equal(of(widgets, 'IMG_TIME').length, 2)
  assert.equal(of(widgets, 'IMG_DATE').length, 2)
})

test('Always On shows only time and date', () => {
  const aod = build().filter((w) => w.show_level === 'ONAL_AOD')
  assert.deepEqual([...new Set(aod.map((w) => w.kind))].sort(), ['IMG', 'IMG_DATE', 'IMG_TIME', 'IMG_WEEK'])
  assert.ok(!build().some((w) => w.show_level === 'ONAL_AOD' && /glow|moon|ring/.test(w.src || '')))
})

test('taps: the moon opens Lịch Âm today, the ring opens Dev Focus', () => {
  const buttons = of(build(), 'BUTTON')
  buttons.forEach((b) => b.click_func())
  assert.deepEqual(launched(), [{ appId: 27102, url: 'page/today' }, { appId: 27101, url: 'page/index' }])
  for (const b of buttons) assert.ok(b.h >= 60 && b.w >= 60, `${b.normal_src} too small`)
  for (const s of SLOTS) assert.ok(of(build(), 'IMG_CLICK').some((c) => c.y === s.y && c.h >= 60))
})

test('the lunar date and moon follow today', () => {
  let widgets = build({ date: [22, 12, 2026] }) // 14/11 lunar
  assert.equal(of(widgets, 'TEXT_IMG').find((w) => w.dot_image === 'small/slash.png').TEXT, '14.11')
  assert.ok(widgets.some((w) => w.SRC === 'moon/14.png'))
  widgets = build({ date: [25, 7, 2025] }) // 1/6 leap
  assert.equal(of(widgets, 'TEXT_IMG').find((w) => w.dot_image === 'small/slash.png').TEXT, '1.6u')
  assert.equal(lunarText({ day: 30, month: 12, leap: false }), '30.12')
})

test('layout: everything drawn stays inside the rounded screen', () => {
  for (const mode of ['normal', 'aod', 'edit']) {
    for (const img of render({ mode, chosen: choose(ACCENTS[0], COMPLICATIONS[8], COMPLICATIONS[4]) })) {
      if (img.type !== 'IMG' || /glow/.test(img.src)) continue
      const box = { x: img.x, y: img.y, ...pngSize(img.src) }
      // Images are drawn on transparent canvases; allow 6 px of empty margin at the corners.
      const inner = { x: box.x + 6, y: box.y + 6, w: box.w - 12, h: box.h - 12 }
      assert.ok(inside(inner), `${mode}: ${img.src} at ${box.x},${box.y}`)
    }
  }
})

test('Always On lights under 10% of the screen', async (t) => {
  let sharp
  try {
    const { execSync } = await import('node:child_process')
    const { createRequire } = await import('node:module')
    sharp = createRequire(`${execSync('npm root -g').toString().trim()}/@zeppos/zeus-cli/package.json`)('sharp')
  } catch {
    return t.skip('sharp from the Zeus CLI is not installed')
  }
  const { compose } = await import('../tools/render.mjs')
  for (const accent of ACCENTS) {
    const px = await sharp(await compose(sharp, render({ chosen: { 100: accent.id }, mode: 'aod' }))).removeAlpha().raw().toBuffer()
    let lit = 0
    for (let i = 0; i < px.length; i += 3) if (px[i] + px[i + 1] + px[i + 2] > 30) lit++
    assert.ok(lit / (SCREEN.w * SCREEN.h) < 0.1, accent.name)
  }
})
