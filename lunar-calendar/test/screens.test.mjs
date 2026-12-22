import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { open, resetWatch, tap, tapOn, texts, zos } from '../tools/zos-stub.mjs'
import { mockups } from '../tools/mockups.mjs'
import { COLOR } from '../utils/view.js'
import { spawnSync } from 'node:child_process'

// Draw every widget at once, so tests can look at all swipe screens right away.
globalThis.drawAtOnce = true

const root = new URL('../', import.meta.url)
const assets = new URL('assets/390x450-amazfit-bip-6/', root)
const shows = (...values) => values.forEach((v) => assert.ok(texts().includes(v), `"${v}" not in ${texts().join(' | ')}`))
const saved = () => JSON.parse(zos.disk.events)

beforeEach(() => resetWatch(new Date(2026, 11, 21, 8)))

test('layout: corners, text width, tap targets and files on every screen', async () => {
  const R = 86
  for (const [name, widgets] of Object.entries(await mockups())) {
    // Tall pages are checked at both ends; there only what is fully visible matters.
    const scrolls = /^(month|day|edit|mine|reminders|todo|prep|items|call)/.test(name)
    for (const w of widgets) {
      if (w.type === 'TEXT' && !w.text) continue
      for (const file of [w.src, w.normal_src, w.press_src, w.font === true ? '' : w.font]) {
        if (file) assert.ok(existsSync(new URL(file, assets)), `missing ${file}`)
      }
      if (w.src === 'glow.png' || w.normal_src === 'tap_full.png') continue // the glass cuts their corners
      const label = `${name}: ${w.type} "${w.text ?? ''}" at ${w.x},${w.y}`
      const edge = Math.min(w.y, 450 - w.y - w.h)
      if (edge < 0) assert.ok(scrolls, `${label} crosses an edge`)
      assert.ok(w.x >= 0 && w.x + w.w <= 390, label)
      const inset = edge >= R || edge < 0 || scrolls ? 0 : R - Math.sqrt(R * R - (R - edge) ** 2)
      assert.ok(w.x >= inset - 1 && 390 - w.x - w.w >= inset - 1, `${label} is in a corner`)
      if (w.type === 'BUTTON') assert.ok(w.h >= 60 && w.w >= 52, `${label} is too small`)
    }
  }
})

test('home: today, coming events, menu', async () => {
  await open('page/today.js')
  assert.deepEqual(zos.swiper, { height: 450, count: 4 })
  shows('Thứ hai, 21/12/2026', '13/11', 'Bính Ngọ', 'Canh Tý', 'Kỷ Tỵ', 'Đại tuyết', 'Thìn 7-9', '47 ngày', 'nhắc nhở đang tắt')
  assert.equal(zos.widgets.find((w) => w.text === 'Thìn 7-9').color, COLOR.accent) // it is 8 o'clock
  tapOn('Giáng sinh')
  zos.screen = 3
  tap('Cả năm')
  for (const label of ['Lịch tháng', 'Đổi ngày', 'Sự kiện', 'Nhắc nhở']) tapOn(label)
  assert.deepEqual(zos.pushed, ['page/day?2461400', 'page/events', 'page/month', 'page/convert', 'page/mine', 'page/reminders'])

  // Coming back shows the same screen; the page follows midnight.
  await open('page/today.js')
  assert.equal(zos.screen, 3)
  zos.now = new Date(2026, 11, 22, 0, 1)
  const { created } = zos
  zos.onPerMinute()
  shows('Thứ ba, 22/12/2026', '14/11', 'Canh Ngọ', 'Vào tiết', 'Đông chí')
  assert.equal(zos.created, created) // updated in place
})

test('widget: today and the nearest three events, refreshed on resume', async () => {
  zos.disk.events = JSON.stringify([{ type: 0, who: 1, day: 16, month: 11 }])
  await open('secondary-widget/index.js')
  shows('13/11', 'Quân đội Nhân dân', 'Giỗ ông nội', 'Giáng sinh')
  zos.now = new Date(2025, 6, 25, 9)
  zos.options.onResume()
  shows('1/6', 'nhuận', 'Thứ sáu, 25/07/2025')
  tapOn('nhuận') // anywhere
  assert.deepEqual(zos.pushed, ['page/today'])
})

test('month: navigation, day detail and back', async () => {
  await open('page/month.js')
  shows('12/2026', '1/11')
  const { created } = zos
  tap('<')
  shows('11/2026')
  assert.ok(zos.created - created <= 5, 'only the footer is made again')
  tap('2027')
  shows('11/2027')
  tap('Hôm nay')
  tap('>')
  tapOn('10')
  assert.deepEqual(zos.pushed, ['page/day?2461416'])
  await open('page/day.js', '2461416')
  shows('10/01/2027', 'còn 20 ngày')
  await open('page/month.js')
  shows('1/2027')
  zos.widgets.find((w) => w.normal_src).click_func() // an empty cell does nothing
  assert.deepEqual(zos.pushed, [])
  await open('page/month.js') // opened from the menu again
  shows('12/2026')
})

test('day: steps, events and adding one', async () => {
  await open('page/day.js', '2461443')
  shows('06/02/2027', '1/1', 'Tết Nguyên Đán', 'còn 47 ngày')
  tap('<')
  shows('29/12', 'Giao thừa')
  tap('Thêm sự kiện')
  assert.deepEqual(zos.pushed, ['page/edit?new:29:12'])
  await open('page/day.js', '2461443')
  shows('29/12') // the day it was left on
})

test('own events: add, edit, delete', async () => {
  await open('page/mine.js')
  tap('+ Thêm')
  assert.deepEqual(zos.pushed, ['page/edit?new'])
  await open('page/edit.js', 'new')
  shows('ngày 13', 'tháng 11', 'Giỗ', '(không ghi)')
  const buttons = (label) => zos.widgets.filter((w) => w.text === label)
  buttons('>')[1].click_func()
  buttons('-1')[1].click_func()
  tap('+5')
  shows('ông nội', 'ngày 18', 'tháng 10')
  tap('Lưu')
  assert.deepEqual(zos.pushed, ['back'])
  assert.deepEqual(saved(), [{ type: 0, who: 1, day: 18, month: 10 }])

  await open('page/mine.js')
  tapOn('Giỗ ông nội')
  assert.deepEqual(zos.pushed, ['page/edit?0'])
  await open('page/edit.js', '0')
  buttons('<')[0].click_func() // the type wraps around
  tap('Lưu')
  assert.equal(saved()[0].type, 4)

  await open('page/edit.js', '0')
  tap('Xóa')
  assert.equal(saved().length, 1)
  tap('+5') // anything else cancels the deletion
  tap('Xóa')
  tap('Chạm lại để xóa')
  assert.deepEqual(saved(), [])

  zos.disk.events = JSON.stringify(Array(12).fill({ type: 0, who: 0, day: 1, month: 1 }))
  await open('page/edit.js', 'new:1:1')
  tap('Lưu')
  assert.equal(zos.toast, 'Tối đa 12 sự kiện')
  assert.equal(saved().length, 12)
})

test('converter: both ways', async () => {
  await open('page/convert.js')
  shows('13/11/2026')
  tap('Dương sang âm')
  shows('21/12/2026', 'ngày 13')
  tap('+1')
  shows('22/12/2026')
  tap('Xem ngày')
  assert.deepEqual(zos.pushed, ['page/day?2461397'])
  await open('page/convert.js')
  shows('22/12/2026', 'ngày 14')
})

test('list of the year', async () => {
  await open('page/events.js')
  const list = zos.widgets.find((w) => w.type === 'SCROLL_LIST')
  assert.equal(list.data_count, list.data_array.length)
  assert.equal(list.data_type_config.at(-1).end, list.data_count - 1)
  list.item_click_func(list, 0)
  assert.deepEqual(zos.pushed, ['page/day?2461397'])
})

test('reminders: set, refresh, fire, fail, deny and switch off', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  await open('page/reminders.js')
  zos.widgets.filter((w) => w.text === 'tắt')[1].click_func()
  shows('tối hôm trước', 'Đang đặt lịch nhắc…')
  assert.equal(zos.alarms.size, 0)
  t.mock.timers.tick(700)
  assert.equal(zos.alarms.size, 12)
  assert.ok(texts().some((v) => v.startsWith('Đã đặt 12 lần nhắc')))

  const [alarm] = zos.alarms.values()
  assert.equal(alarm.url, 'app-service/remind')
  assert.equal(alarm.store, true)
  await open('app-service/remind.js', alarm.param)
  assert.equal(zos.notified[0].content, 'Ngày mai 23/12: Rằm tháng 11 (Mua hoa, Mua hoa quả, Thắp hương)')
  await open('app-service/remind.js', 'unknown')
  assert.ok(zos.notified[1].content)

  // Opening the app again the same day changes nothing; the next day it plans again.
  const { nextAlarm } = zos
  await open('page/today.js')
  assert.equal(zos.nextAlarm, nextAlarm)
  zos.now = new Date(2026, 11, 24, 9)
  await open('page/today.js')
  assert.ok(zos.nextAlarm > nextAlarm)
  assert.equal(zos.alarms.size, 11)
  assert.ok([...zos.alarms.values()].every((a) => a.time * 1000 > zos.now.getTime()))

  zos.alarmFails = true
  zos.now = new Date(2026, 11, 25, 9)
  await open('page/today.js')
  await open('page/reminders.js')
  assert.ok(texts().some((v) => v.includes('không đặt được')))
  zos.alarmFails = false
  await open('page/today.js') // tried again
  assert.equal(zos.alarms.size, 11)

  zos.permission = 0
  await open('page/reminders.js')
  assert.ok(texts().some((v) => v.startsWith('Chưa có quyền')))
  zos.permission = 2
  await open('page/reminders.js')
  for (let i = 0; i < 3; i++) zos.widgets.filter((w) => /trước|sáng/.test(w.text))[0].click_func()
  zos.options.onDestroy() // leaving before the pause is over still saves
  assert.equal(zos.alarms.size, 0)
})

const RAM = 2461398 // 23/12/2026, rằm tháng 11
const ticks = () => JSON.parse(zos.disk.ticks).ticks
const people = () => JSON.parse(zos.disk.calls).people
const box = (label) => {
  const { y } = zos.widgets.find((w) => w.type === 'TEXT' && w.text === label)
  return zos.widgets.find((w) => w.type === 'IMG' && w.y > y - 30 && w.y < y + 40 && /^check_/.test(w.src)).src
}

test('checklists: tick on the day page and in "Việc hôm nay", one set of ticks per occurrence', async () => {
  zos.now = new Date(2026, 11, 22, 19)
  await open('page/todo.js')
  shows('Rằm tháng 11 · ngày mai: 0/3', 'Mua hoa', 'Sửa danh sách')
  tapOn('Mua hoa')
  shows('Rằm tháng 11 · ngày mai: 1/3')
  assert.equal(box('Mua hoa'), 'check_on.png')
  assert.deepEqual(ticks(), { [`${RAM}:r`]: [0] })

  await open('page/day.js', `${RAM}`)
  shows('Rằm tháng 11: 1/3')
  tapOn('Thắp hương')
  assert.deepEqual(ticks(), { [`${RAM}:r`]: [0, 2] })
  const { created } = zos
  tapOn('Thắp hương')
  assert.equal(zos.created, created) // only the box image changes
  await open('page/day.js', `${RAM - 2}`) // a past day: nothing to tick
  assert.ok(!texts().some((t) => t.startsWith('Rằm')))

  await open('page/today.js')
  shows('Rằm tháng 11', 'ngày mai · còn 2 việc', '1/3')
  await open('secondary-widget/index.js')
  shows('Rằm tháng 11', 'còn 2 việc', 'ngày mai')

  zos.now = new Date(2027, 0, 21, 19) // the next rằm starts empty
  await open('page/todo.js')
  shows('Rằm tháng Chạp · ngày mai: 0/3')
  zos.now = new Date(2026, 11, 26, 9)
  await open('page/todo.js')
  shows('Hôm nay và ngày mai không có việc cần chuẩn bị.', 'mùng 1: 13 ngày · rằm: 27 ngày')
  tap('Sửa danh sách')
  tap('Gọi về nhà')
  assert.deepEqual(zos.pushed, ['page/prep', 'page/calls'])
})

test('checklists: choose the items of mùng 1, rằm and an own event', async () => {
  zos.disk.events = JSON.stringify([{ type: 1, who: 6, day: 20, month: 11 }])
  await open('page/prep.js')
  shows('Mùng 1', 'Rằm', 'Sinh nhật mẹ', '3 việc')
  tapOn('Rằm')
  tapOn('Sinh nhật mẹ')
  assert.deepEqual(zos.pushed, ['page/items?full', 'page/items?0'])

  await open('page/items.js', 'full')
  shows('Rằm', 'đã chọn 3/8 việc')
  tapOn('Mua hoa')
  tapOn('Đi chùa')
  shows('đã chọn 3/8 việc')
  assert.deepEqual(JSON.parse(zos.disk.prep), { v: 1, first: [0, 1, 2], full: [1, 2, 14] })
  for (const label of ['Mua quà', 'Mua bánh kem', 'Gọi điện chúc', 'Đặt bàn', 'Dọn nhà']) tapOn(label)
  shows('đã chọn 8/8 việc')
  tapOn('Ăn chay')
  assert.equal(zos.toast, 'Tối đa 8 việc')
  tap('Xong')
  assert.deepEqual(zos.pushed, ['back'])

  // From the edit page: unsaved changes are kept while the list is changed.
  await open('page/edit.js', '0')
  shows('Việc chuẩn bị (3)')
  tap('+5')
  tap('Việc chuẩn bị (3)')
  assert.deepEqual(zos.pushed, ['page/items?0'])
  await open('page/items.js', '0')
  shows('Sinh nhật mẹ')
  tapOn('Mua quà')
  await open('page/edit.js', '0')
  shows('ngày 25', 'Việc chuẩn bị (2)')
  tap('Lưu')
  assert.deepEqual(saved(), [{ type: 1, who: 6, day: 25, month: 11, items: [19, 20] }])
})

test('reminders leave out items ticked after they were set', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  await open('page/reminders.js')
  zos.widgets.filter((w) => w.text === 'tắt')[1].click_func() // rằm: the evening before
  t.mock.timers.tick(700)
  const [alarm] = zos.alarms.values()
  zos.disk.ticks = JSON.stringify({ v: 1, ticks: { [`${RAM}:r`]: [0, 1] } })
  await open('app-service/remind.js', alarm.param)
  assert.equal(zos.notified[0].content, 'Ngày mai 23/12: Rằm tháng 11 (Thắp hương)')
  // A plan saved by 3.0 has only words.
  zos.disk.plan = JSON.stringify({ texts: { 5: 'Ngày mai 23/12: Rằm tháng 11' } })
  await open('app-service/remind.js', '5')
  assert.equal(zos.notified[1].content, 'Ngày mai 23/12: Rằm tháng 11')
})

test('gọi về nhà: add, call, undo, edit, delete and remind', async (t) => {
  await open('page/calls.js')
  shows('0/6 người · nhắc: tắt')
  tap('+ Thêm người')
  assert.deepEqual(zos.pushed, ['page/call?new'])
  await open('page/call.js', 'new')
  shows('Bố mẹ', 'mỗi 7 ngày', 'chưa ghi lần gọi', 'nên gọi hôm nay')
  const buttons = (label) => zos.widgets.filter((w) => w.text === label)
  buttons('>')[0].click_func()
  buttons('>')[0].click_func()
  buttons('<')[1].click_func()
  for (let i = 0; i < 6; i++) buttons('>')[2].click_func()
  shows('Mẹ', 'mỗi 3 ngày', 'gọi 5 ngày trước', 'đã quá 2 ngày')
  tap('Lưu')
  const today = 2461396
  assert.deepEqual(people(), [{ who: 2, every: 3, last: today - 5, prev: null }])

  await open('page/calls.js')
  shows('Mẹ', '5 ngày · quá 2')
  assert.equal(zos.widgets.find((w) => w.text === '5 ngày · quá 2').color, COLOR.red)
  tap('Vừa gọi')
  assert.equal(zos.toast, 'Đã ghi: gọi Mẹ hôm nay')
  shows('hôm nay · mỗi 3', 'Hoàn tác')
  tap('Hoàn tác')
  assert.deepEqual(people()[0].last, today - 5)
  tap('Vừa gọi')
  tapOn('Mẹ')
  assert.deepEqual(zos.pushed, ['page/call?0'])

  // The reminder: on the due day at the evening hour, planned again when leaving.
  t.mock.timers.enable({ apis: ['setTimeout'] })
  await open('page/reminders.js')
  zos.widgets.filter((w) => w.text === 'tắt')[4].click_func() // Gọi nhà
  t.mock.timers.tick(700)
  shows('lúc tối')
  const time = (a) => new Date(a.time * 1000).toString().slice(4, 18)
  assert.deepEqual([...zos.alarms.values()].map(time), ['Dec 24 2026 20'])
  await open('page/calls.js')
  tap('Hoàn tác')
  zos.options.onDestroy()
  assert.deepEqual([...zos.alarms.values()].map(time), ['Dec 21 2026 20'])
  await open('app-service/remind.js', [...zos.alarms.values()][0].param)
  assert.equal(zos.notified[0].content, 'Gọi về nhà: Mẹ (5 ngày). Mở app Lịch Âm để đặt lịch nhắc tiếp.')

  // Home, the widget and "Việc hôm nay" show who is late.
  await open('page/today.js')
  shows('Gọi về nhà', 'Mẹ', 'quá 2 ngày')
  await open('secondary-widget/index.js')
  shows('Gọi về nhà', 'Mẹ', 'quá 2 ngày')
  await open('page/todo.js')
  tap('Vừa gọi')
  zos.options.onDestroy()
  assert.equal(people()[0].last, today)

  await open('page/call.js', '0')
  tap('Xóa')
  tap('Chạm lại để xóa')
  assert.deepEqual(people(), [])
  zos.disk.calls = JSON.stringify({ v: 1, people: Array(6).fill({ who: 1, every: 7, last: null }) })
  await open('page/calls.js')
  assert.ok(!texts().includes('+ Thêm người'))
  await open('page/call.js', 'new')
  tap('Lưu')
  assert.equal(zos.toast, 'Tối đa 6 người')
})

test('3.0 data still opens everywhere', async () => {
  zos.disk.events = JSON.stringify([{ type: 0, who: 1, day: 15, month: 11 }])
  zos.disk.reminders = JSON.stringify({ first: 1, full: 2, holiday: 0, mine: 3, evening: 20, morning: 7 })
  zos.disk.plan = JSON.stringify({ sig: 'old', texts: {}, count: 3, failed: 0, until: 1 })
  for (const file of ['page/today.js', 'secondary-widget/index.js', 'page/todo.js', 'page/calls.js', 'page/reminders.js', 'page/prep.js']) {
    await open(file)
  }
  shows('Giỗ ông nội', '5 việc')
  assert.ok(zos.alarms.size > 0) // planned again with the new reminder words
  assert.ok(JSON.parse(zos.disk.plan).notes)
})

// A page starts with empty tables on the watch, so each one is measured in a fresh process.
test('new-moon calculations per screen stay within budget', (t) => {
  const code = (file, params) => `
    const { open, zos } = await import('./tools/zos-stub.mjs')
    const { stats } = await import('./utils/lunar.js')
    zos.disk.reminders = '{"first":3,"full":3,"holiday":3,"mine":3}'
    await open('${file}', ${JSON.stringify(params)})
    console.log(stats.newMoons, zos.widgets.length)`
  const measured = {}
  for (const [file, budget, params] of [
    ['secondary-widget/index.js', 60], ['page/today.js', 60], ['page/month.js', 40], ['page/day.js', 40, '2461396'],
    ['page/events.js', 60], ['page/mine.js', 60], ['page/edit.js', 40, 'new'], ['page/convert.js', 40],
    ['page/todo.js', 40], ['page/calls.js', 10], ['page/prep.js', 10], ['page/items.js', 10, 'full'], ['page/call.js', 10, 'new'],
  ]) {
    const { stdout, stderr } = spawnSync(process.execPath, ['--input-type=module', '-e', code(file, params)], { cwd: root })
    const [moons, widgets] = `${stdout}`.split(' ').map(Number)
    assert.ok(moons >= 0 && moons <= budget, `${file}: ${stdout}${stderr}`)
    measured[file] = `${moons} new moons, ${widgets} widgets`
  }
  t.diagnostic(JSON.stringify(measured, null, 1))
})

// Zeus adds the language to the preview name: preview.png means preview_en-US.png.
test('files named in app.json exist', () => {
  const app = JSON.parse(readFileSync(new URL('app.json', root)))
  const { module } = app.targets['390x450-amazfit-bip-6']
  const [widget] = module['secondary-widget'].widgets
  for (const path of [...module.page.pages, ...module['app-service'].services, widget.path]) {
    assert.ok(existsSync(new URL(`${path}.js`, root)), path)
  }
  for (const image of [app.app.icon, widget.icon, 'preview_en-US.png']) assert.ok(existsSync(new URL(image, assets)))
})
