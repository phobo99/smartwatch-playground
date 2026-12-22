import test from 'node:test'
import assert from 'node:assert/strict'
import { reset, zepp } from './zepp-stubs.mjs'

const { createCanvas } = await import('../utils/draw.js')

// 60 rectangles, 20 px apart: 23 on the first screen (y < 450), 37 below it.
const OPS = Array.from({ length: 60 }, (_, i) => ({ type: 'rect', x: 0, y: i * 20, w: 10, h: 10, color: 0 }))
const FIRST = OPS.filter((op) => op.y < 450).length

test('a long page shows its first screen first and makes the rest right after', async () => {
  reset()
  globalThis.drawAtOnce = false
  try {
    const canvas = createCanvas(() => {})
    canvas(OPS)
    assert.equal(zepp.widgets.length, FIRST)
    await new Promise((resolve) => setTimeout(resolve, 0))
    assert.equal(zepp.widgets.length, OPS.length)

    // A redraw that comes before the rest is made finishes it first: still one widget per op.
    reset()
    const again = createCanvas(() => {})
    again(OPS)
    again(OPS.map((op) => ({ ...op, color: 2 })))
    assert.equal(zepp.widgets.length, OPS.length)
    assert.ok(zepp.widgets.every((w) => w.color === 2))
    await new Promise((resolve) => setTimeout(resolve, 0))
    assert.equal(zepp.widgets.length, OPS.length) // nothing made twice

    // A small screen, such as the swipe widget, is drawn in one go.
    reset()
    createCanvas(() => {})(OPS.slice(0, 20))
    assert.equal(zepp.widgets.length, 20)
  } finally {
    globalThis.drawAtOnce = true
  }
})
