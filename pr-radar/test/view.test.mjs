import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { ageText, formatTime, textWidth, wrap } from '../utils/text.js'
import { COLOR, prUrl, SCREEN_H } from '../utils/view.js'
import { NOW } from './fixtures.mjs'
import { errors, homeOps, homes, pages, widgets } from './states.mjs'

const ASSETS = new URL('../assets/390x450-amazfit-bip-6/', import.meta.url)
const texts = (ops) => ops.map((op) => op.text)
const color = (ops, text) => ops.find((op) => op.text === text)?.color

function checkBoxes(ops) {
  for (const op of ops) {
    assert.ok([op.x, op.y, op.w, op.h].every((n) => Number.isInteger(n) && n >= 0), JSON.stringify(op))
    if (op.type === 'text') {
      assert.equal(typeof op.text, 'string')
      assert.ok(!/undefined|null|NaN/.test(op.text), op.text)
      assert.ok(textWidth(op.text, op.size) <= op.w + 4, `too wide: ${op.text} (${op.w})`)
    }
    if (op.action) assert.ok(op.h >= 60, op.text)
    if (op.type === 'tap') for (const end of ['', '_press']) {
      const png = readFileSync(new URL(`${op.src}${end}.png`, ASSETS))
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [op.w, op.h])
    }
  }
  const solid = ops.filter((op) => op.type === 'text' || op.type === 'button' || op.type === 'qr')
  solid.forEach((a, i) => solid.slice(i + 1).forEach((b) => {
    const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
    assert.ok(!overlap, `"${a.text}" overlaps "${b.text}"`)
  }))
}

// Distance the 86 px rounded corners take from both sides at this height.
function checkCorners(ops) {
  const R = 86
  for (const op of ops) {
    if (op.src === 'glow' || op.src === 'tap_full') continue // the glass cuts their corners
    const y = op.y % SCREEN_H
    const edge = Math.min(y, SCREEN_H - y - op.h)
    assert.ok(edge >= 0, `${op.type} ${op.text} crosses a screen edge`)
    const inset = edge >= R ? 0 : R - Math.sqrt(R * R - (R - edge) ** 2)
    // Centred text only uses part of its box.
    const spare = op.align === 'center' ? (op.w - textWidth(op.text, op.size)) / 2 : 0
    assert.ok(op.x + spare >= inset && 390 - op.x - op.w + spare >= inset, `${op.type} ${op.text} at y=${y}`)
  }
}

for (const [name, ops] of [...Object.entries(homeOps), ...Object.entries(widgets)]) {
  test(`fixed screens "${name}": nothing cut or overlapping`, () => { checkBoxes(ops); checkCorners(ops) })
}
for (const [name, ops] of Object.entries(pages)) {
  test(`scrolling page "${name}": nothing cut or overlapping`, () => {
    checkBoxes(ops)
    checkCorners(ops.filter((op) => op.y < 86).map((op) => ({ ...op, h: Math.min(op.h, 200) })))
    assert.ok(ops.every((op) => op.src === 'glow' || op.x >= 25 && op.x + op.w <= 365))
  })
}

test('overview: counts, CI summary, oldest review with its age', () => {
  const ops = homeOps.loaded.filter((op) => op.y < SCREEN_H)
  assert.deepEqual(ops.filter((op) => op.type === 'button').map((op) => [op.text, op.action.list]),
    [['5', 'review'], ['7', 'mine'], ['2', 'own']])
  for (const label of ['CI của 9 PR', '3 lỗi', '2 chạy', '2 đạt', '2 khác', 'Đổi thư viện ngày giờ', '34 ngày', 'cập nhật 14:30']) {
    assert.ok(texts(ops).includes(label), label)
  }
  assert.equal(color(ops, '34 ngày'), COLOR.amber) // stale
  assert.ok(texts(homeOps.news).includes('mới: 1 review, 2 CI lỗi'))
})

test('one screen per visible list, between overview and connection', () => {
  const screens = (ops) => Math.floor(Math.max(...ops.map((op) => op.y)) / SCREEN_H) + 1
  assert.equal(screens(homeOps.loaded), 5)
  assert.equal(screens(homeOps.one_list), 3)
  assert.ok(!texts(homeOps.one_list).includes('chờ lâu nhất'))
})

test('connection: rate limit, account, errors keep old data', () => {
  assert.ok(texts(homeOps.loaded).includes('4987/5000') && texts(homeOps.loaded).includes('mai-demo'))
  assert.equal(color(homeOps.low, '12/5000'), COLOR.amber)
  const failed = texts(homeOps['network+data'])
  assert.ok(failed.includes('Không có mạng') && failed.includes('số cũ 14:30') && failed.includes('Thêm trang cài đặt'))
  assert.equal(new Set(errors.map(({ code }) => texts(homeOps[code])[2])).size, errors.length)
  assert.ok(Object.keys(homes).length > 20)
})

test('lists: hidden rows, authors, decisions and stale colour', () => {
  assert.ok(texts(pages['list review']).includes('+2 PR nữa trên GitHub'))
  assert.ok(texts(pages['list own']).includes('dependabot'))
  assert.ok(texts(pages['list mine']).includes('đã duyệt') && texts(pages['list mine']).includes('cần sửa'))
  assert.equal(color(pages['list mine'], 'sửa 8 ngày'), COLOR.amber)
  assert.equal(color(pages['list mine'], 'sửa 5 ngày'), COLOR.dim)
})

test('detail: every requested field and the QR code', () => {
  const all = texts(pages.detail)
  for (const value of ['mai-demo/web-shop#402', 'mai-demo', '6 ngày', '1 ngày', 'không', 'cần sửa', 'lỗi', 'xung đột',
    '+1240 -86', '17', '9', 'số liệu 3 phút trước']) assert.ok(all.includes(value), value)
  assert.ok(all.join(' ').includes('bug, performance') && all.join(' ').includes('→ main'))
  assert.equal(pages.detail.find((op) => op.type === 'qr').text, 'https://github.com/mai-demo/web-shop/pull/402')
  assert.equal(prUrl({ repo: 'a/b', number: 1 }), 'https://github.com/a/b/pull/1')
  assert.ok(texts(pages['detail refused']).filter((t) => t === 'không có quyền').length >= 3)
  assert.ok(!texts(pages['detail merged']).includes('merge')) // conflicts no longer matter
})

test('text helpers', () => {
  assert.deepEqual(wrap('aaa bbb ccc ddd', 8, 2), ['aaa bbb', 'ccc ddd'])
  assert.deepEqual(wrap('abcdefghijkl', 5, 2), ['abcd', 'efg…'])
  assert.deepEqual(wrap('日本語テスト', 6, 2), ['日本語', 'テスト'])
  assert.deepEqual(wrap('', 5, 2), [])
  assert.equal(formatTime(NOW - 86400000, NOW), '14:32 20/12')
  assert.deepEqual([-5, 0.5, 59, 61, 1500, 60 * 24 * 90].map((m) => ageText(NOW - m * 60000, NOW)),
    ['vừa xong', 'vừa xong', '59 phút', '1 giờ', '1 ngày', '3 tháng'])
})
