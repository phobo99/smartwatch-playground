// Runs the real page and widget against stubbed @zos modules.
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { loadEntry, reset, zepp } from './zepp-stubs.mjs'
import { samples } from '../tools/samples.mjs'

const main = await loadEntry('Page', 'page/index')
const swipe = await loadEntry('SecondaryWidget', 'secondary-widget/index')

function open(page) {
  zepp.widgets = []
  page.build()
}
const shown = () => zepp.widgets.filter((w) => w.text !== undefined).map((w) => w.text)
const has = (...texts) => texts.forEach((t) => assert.ok(shown().includes(t), `"${t}" not in ${shown().join(' | ')}`))
const tap = (text) => {
  const button = zepp.widgets.find((w) => w.type === 'BUTTON' && w.text === text)
  assert.ok(button, `no button "${text}"`)
  button.click_func()
}
const petSrc = () => zepp.widgets.find((w) => w.src && w.src.startsWith('pet/')).src
const saved = () => JSON.parse(zepp.disk['pet.v1'])
const MIN = 60000

test.beforeEach(() => {
  reset()
  mock.timers.enable({ apis: ['setInterval', 'Date'], now: new Date(2026, 11, 22, 15, 0).getTime() })
})
test.afterEach(() => { main.onDestroy(); swipe.onDestroy(); mock.timers.reset() })

test('the page shows the pet, why it feels so, and animates in place', () => {
  zepp.sensor.steps = 1200
  zepp.sensor.stand = 3
  open(main)
  assert.equal(zepp.swiper.count, 4)
  has('Bông · cấp 1', 'Hơi buồn', 'Hôm nay mới đi 1.200 bước, đi dạo cùng mình nhé?', 'Cho ăn', 'Chơi')
  has('Hôm nay', '1.200 / 8k', '7 giờ', '3/12 giờ', '0 bữa', '7 ngày', 'Lớn lên', 'Bên nhau 1 ngày')
  assert.equal(petSrc(), 'pet/s0_sad_0.png')
  const before = [...zepp.widgets]
  mock.timers.tick(700)
  assert.equal(petSrc(), 'pet/s0_sad_1.png')
  assert.ok(before.every((w, i) => w === zepp.widgets[i]), 'frames update in place')
  assert.equal(saved().days['2026-12-22'].steps, 1200)
})

test('feeding and playing react, give XP once, and are saved', () => {
  open(main)
  tap('Cho ăn')
  has('Phấn khích', 'Măm măm, ngon quá! +5 XP', '1 bữa')
  tap('Cho ăn')
  has('Bông còn no, để bữa sau nhé', '1 bữa')
  tap('Chơi')
  has('1 lần')
  assert.deepEqual(saved().days['2026-12-22'].meals, [900])
  mock.timers.tick(6 * MIN)
  assert.ok(!shown().includes('Bông còn no, để bữa sau nhé'))
})

test('the widget sees what the page saved and opens the app', () => {
  open(main)
  tap('Cho ăn')
  main.onDestroy()
  open(swipe)
  has('Phấn khích', 'Bông · cấp 1')
  assert.ok(!shown().includes('Cho ăn'))
  const full = zepp.widgets.find((w) => w.normal_src === 'tap_full.png')
  full.click_func()
  assert.equal(zepp.pushed.url, 'page/index')
  zepp.sensor.steps = 9000
  mock.timers.tick(10 * MIN)
  swipe.onResume()
  has('Đã đi 9.000 bước, đủ mục tiêu rồi!')
})

test('at night the pet sleeps and there is nothing to press', () => {
  mock.timers.setTime(new Date(2026, 11, 22, 23, 0).getTime())
  open(main)
  has('Đang ngủ')
  assert.ok(!shown().includes('Cho ăn'))
  assert.match(petSrc(), /sleeping/)
})

test('missing or broken sensors are handled', () => {
  zepp.sensor = {
    steps: () => { throw new Error('no permission') }, goal: 0, sleep: () => { throw new Error('x') },
    stand: 0, standGoal: 0, rest: undefined,
  }
  open(main)
  has('Bước chân', '0 / 8k', 'chưa có', 'Chưa có nhịp tim nghỉ')
  const day = saved().days['2026-12-22']
  assert.deepEqual([day.sleep, day.stand, day.rest], [null, null, null])
})

test('days add up to levels and growth', () => {
  zepp.sensor = { steps: 8000, goal: 8000, sleep: 420, stand: 12, standGoal: 12, rest: 60 }
  for (let d = 0; d < 4; d++) {
    mock.timers.setTime(new Date(2026, 11, 22 + d, 12, 0).getTime())
    open(main)
    if (d < 3) main.onDestroy()
  }
  has('Bông vừa lớn thêm một chút!', 'Cấp 3', 'Bên nhau 4 ngày')
  assert.match(petSrc(), /^pet\/s1_/)
})

test('old saved data opens', () => {
  zepp.disk['pet.v1'] = '{"v":1,"days":{"2026-12-21":{"steps":4000,"meals":[600]}},"born":"2026-12-01"}'
  open(main)
  has('Bên nhau 22 ngày')
  zepp.disk['pet.v1'] = 'garbage'
  open(main)
  has('Bông · cấp 1')
})

test('everything stays inside the rounded screen and buttons are easy to hit', () => {
  const R = 86
  for (const [name, ops] of Object.entries(samples())) {
    for (const op of ops) {
      if (op.type === 'image' && op.src === 'glow') continue // the glass cuts its corners
      if (op.src === 'tap_full') continue
      const what = `${name}: ${op.type} ${op.text ?? op.src ?? ''} at y=${op.y}`
      const edge = Math.min(op.y, 450 - op.y - op.h)
      assert.ok(edge >= 0, what)
      const inset = edge >= R ? 0 : R - Math.sqrt(R * R - (R - edge) ** 2)
      assert.ok(op.x >= inset && 390 - op.x - op.w >= inset, what)
      if (op.action) assert.ok(op.h >= 60, what)
      if (op.type === 'image') assert.ok(existsSync(new URL(`../assets/390x450-amazfit-bip-6/${op.src}.png`, import.meta.url)), op.src)
    }
    const taps = ops.filter((op) => op.action && op.src !== 'tap_full')
    taps.forEach((a, i) => taps.slice(i + 1).forEach((b) => assert.ok(
      a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${name}: overlapping taps`)))
  }
})

test('every pet image exists, and app.json points at files that exist', () => {
  for (const stage of [0, 1, 2]) {
    for (const mood of ['happy', 'normal', 'sleepy', 'sad', 'excited', 'sleeping']) {
      for (const frame of [0, 1]) assert.ok(existsSync(new URL(`../assets/390x450-amazfit-bip-6/pet/s${stage}_${mood}_${frame}.png`, import.meta.url)))
    }
  }
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url)))
  assert.equal(app.app.appId, 27110)
  const { module } = app.targets['390x450-amazfit-bip-6']
  const files = [...module.page.pages, ...module['secondary-widget'].widgets.map((w) => w.path)]
  files.forEach((f) => assert.ok(existsSync(new URL(`../${f}.js`, import.meta.url)), f))
  for (const f of ['icon.png', 'preview_en-US.png', 'tap_full_press.png']) {
    assert.ok(existsSync(new URL(`../assets/390x450-amazfit-bip-6/${f}`, import.meta.url)), f)
  }
  for (const p of ['step', 'sleep', 'stand', 'heart_rate']) assert.ok(app.permissions.includes(`data:user.hd.${p}`))
})
