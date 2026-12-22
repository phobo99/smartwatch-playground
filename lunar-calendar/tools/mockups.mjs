// Every screen and state, built by the real page code: { name: widgets of one 390x450 view }.
import { open, resetWatch, tap, zos } from './zos-stub.mjs'
import { julianDay } from '../utils/lunar.js'

const SCREEN = 450
const MINE = [
  { type: 0, who: 3, day: 30, month: 12 }, { type: 1, who: 6, day: 20, month: 11 }, { type: 0, who: 2, day: 10, month: 3 },
]
const day = (d, m, y) => `${julianDay(d, m, y)}`
const jd = (d, m, y) => julianDay(d, m, y)
// Mẹ is 2 days late, Bố called 3 days ago, nobody wrote down a call to ông bà yet.
const PEOPLE = (today) => JSON.stringify({ v: 1, people: [
  { who: 2, every: 7, last: today - 9, prev: null }, { who: 1, every: 7, last: today - 3, prev: null },
  { who: 3, every: 14, last: null, prev: null },
] })

// SCROLL_LIST as the watch lays it out, from the first item.
function flatten(item) {
  if (item.type !== 'SCROLL_LIST') return [item]
  return item.data_array.flatMap((row, i) => {
    const range = item.data_type_config.find(({ start, end }) => i >= start && i <= end)
    const type = item.item_config.find(({ type_id }) => type_id === range.type_id)
    const y = item.y + i * (type.item_height + item.item_space)
    if (y + type.item_height > item.y + item.h) return []
    return [
      { type: 'FILL_RECT', x: item.x, y, w: item.w, h: type.item_height, color: type.item_bg_color, radius: type.item_bg_radius },
      ...type.text_view.map((v) => ({ ...v, type: 'TEXT', font: true, x: item.x + v.x, y: y + v.y, text: row[v.key] })),
    ]
  })
}

// What is visible when the page is scrolled to an offset.
export const viewAt = (offset) => zos.widgets.flatMap(flatten)
  .filter((w) => w.y + w.h > offset && w.y < offset + SCREEN)
  .map((w) => ({ ...w, y: w.y - offset }))
export const pageHeight = () => Math.max(SCREEN, ...zos.widgets.map((w) => w.y + w.h))

export async function mockups() {
  const shots = {}
  const shoot = (name, offset = 0) => { shots[name] = viewAt(offset) }
  const end = () => pageHeight() - SCREEN
  const scrolled = async (name, file, params) => {
    await open(file, params)
    shoot(name)
    if (end() > 0) shoot(`${name}-end`, end())
  }
  const start = (now, mine = MINE) => {
    resetWatch(now)
    zos.disk.events = JSON.stringify(mine)
  }

  start(new Date(2026, 11, 21, 8))
  await open('secondary-widget/index.js')
  shoot('widget')
  await open('page/today.js')
  shoot('home-1')
  shoot('home-2', 450)
  shoot('home-3', 900)
  shoot('home-4', 1350)
  await scrolled('month', 'page/month.js')
  await scrolled('day-today', 'page/day.js', day(21, 12, 2026))
  await scrolled('day-tet', 'page/day.js', day(6, 2, 2027))
  await open('page/events.js')
  shoot('events')
  await scrolled('mine', 'page/mine.js')
  await scrolled('edit', 'page/edit.js', '0')
  tap('Xóa')
  shoot('edit-confirm', end())
  await scrolled('edit-new', 'page/edit.js', 'new')
  await open('page/convert.js')
  shoot('convert-solar')
  tap('Dương sang âm')
  shoot('convert-lunar')
  await scrolled('reminders-off', 'page/reminders.js')
  zos.disk.reminders = JSON.stringify({ first: 1, full: 2, holiday: 3, mine: 3, evening: 20, morning: 7 })
  await open('page/today.js')
  shoot('home-4-on', 1350)
  await scrolled('reminders-on', 'page/reminders.js')
  zos.permission = 0
  await open('page/reminders.js')
  shoot('reminders-denied')

  // The day before rằm: a list to finish, people to call.
  start(new Date(2026, 11, 22, 19))
  zos.disk.calls = PEOPLE(jd(22, 12, 2026))
  zos.disk.ticks = JSON.stringify({ v: 1, ticks: { [`${jd(23, 12, 2026)}:r`]: [0] } })
  await open('secondary-widget/index.js')
  shoot('widget-todo')
  await open('page/today.js')
  shoot('home-2-todo', 450)
  await scrolled('todo', 'page/todo.js')
  await scrolled('day-prep', 'page/day.js', day(23, 12, 2026))
  await scrolled('calls', 'page/calls.js')
  await scrolled('call-edit', 'page/call.js', '0')
  await scrolled('call-new', 'page/call.js', 'new')
  await scrolled('prep', 'page/prep.js')
  await scrolled('items', 'page/items.js', '0')
  zos.disk.ticks = JSON.stringify({ v: 1, ticks: { [`${jd(23, 12, 2026)}:r`]: [0, 1, 2] } })
  zos.disk.calls = JSON.stringify({ v: 1, people: [{ who: 2, every: 7, last: jd(22, 12, 2026), prev: null }] })
  await open('page/today.js')
  shoot('home-2-done', 450)
  await scrolled('calls-called', 'page/calls.js')

  start(new Date(2025, 7, 18, 12), [])
  await open('page/today.js')
  shoot('home-1-leap')
  await open('secondary-widget/index.js')
  shoot('widget-leap')
  await scrolled('month-leap', 'page/month.js')
  await scrolled('day-leap', 'page/day.js', day(25, 7, 2025))
  await scrolled('mine-empty', 'page/mine.js')
  await scrolled('todo-empty', 'page/todo.js')
  await scrolled('calls-empty', 'page/calls.js')
  await scrolled('prep-empty', 'page/prep.js')
  await open('page/convert.js')
  tap('Dương sang âm')
  shoot('convert-leap')
  start(new Date(2027, 1, 6, 0))
  await open('page/today.js')
  shoot('home-1-tet')
  shoot('home-2-tet', 450)
  start(new Date(2026, 7, 10, 12), Array.from({ length: 12 }, (_, i) => ({ type: i % 5, who: i, day: i + 1, month: i + 1 })))
  await scrolled('month-6-rows', 'page/month.js')
  await scrolled('mine-full', 'page/mine.js')
  return shots
}
