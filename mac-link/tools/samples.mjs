// One example of every screen and state, built with the real view code. Used by design/mockups.mjs.
import { parseSettings } from '../utils/settings.js'
import { buildList, buildScreens, buildSettings, buildWidget } from '../utils/view.js'

const M = 60000
const NOW = new Date(2026, 11, 22, 14, 5).getTime()
const job = (name, minsAgo, ms, code) => ({ id: NOW - minsAgo * M, name, end: NOW - minsAgo * M, ms, code })
const event = (title, inMin, len) => ({ title, start: NOW + inMin * M, end: NOW + (inMin + len) * M })
const items = (list) => list.map(([text, done]) => ({ text, done: !!done }))
const lists = [
  { name: 'đi-chợ', items: items([['Sữa tươi không đường', 1], ['Trứng gà'], ['Rau muống'], ['Cà phê hạt', 1], ['Giấy ăn']]) },
  { name: 'ghi-chu', items: items([['Gọi lại cho anh Minh về hợp đồng thuê nhà tháng sau'], ['Xem lại PR #482', 1]]) },
  { name: 'việc-nhà', items: items([['Đổ rác', 1], ['Tưới cây', 1]]) },
  { name: 'đọc-sau', items: [] },
]
const cache = {
  at: NOW,
  jobs: [
    job('npm test', 2, 95_000, 0), job('cargo build', 18, 412_000, 101), job('docker compose', 64, 3_725_000, 0),
    job('pnpm lint', 300, 12_000, 0),
  ],
  calendar: { status: 'ok', events: [event('Standup nhóm Mobile', 25, 15), event('1:1 với chị Lan', 85, 30), event('Review thiết kế API', 140, 60), event('Demo sprint', 200, 45)] },
  lists,
  audio: { volume: 44, muted: false },
}

const NAMES = ['jobs', 'calendar', 'control', 'lists', 'notes', 'connection']

export function samples() {
  const settings = parseSettings('')
  const shots = {}
  const cut = (ops, i) => ops.filter((op) => Math.floor(op.y / 450) === i).map((op) => ({ ...op, y: op.y - i * 450 }))
  const add = (prefix, state, only = NAMES) => {
    const ops = buildScreens({ settings, errors: 0, ...state }, NOW)
    only.forEach((name) => { shots[`${prefix}${name}`] = cut(ops, NAMES.indexOf(name)) })
  }
  const cal = (status, events = []) => ({ ...cache, calendar: { status, events } })

  add('', { cache, ms: 38, total: 610 })
  shots.widget = buildWidget(cache, NOW + 3 * M)
  shots['widget live'] = buildWidget({ ...cache, calendar: { status: 'ok', events: [event('Standup nhóm Mobile', -5, 15)] } }, NOW)
  shots['widget later'] = buildWidget({ ...cache, calendar: { status: 'ok', events: [event('Demo sprint', 200, 45)] } }, NOW)
  shots['widget free'] = buildWidget({ ...cal('ok'), jobs: [job('cargo build', 1, 412_000, 101)] }, NOW)
  shots['widget denied'] = buildWidget({ ...cal('denied'), jobs: [], audio: null }, NOW + 3 * 60 * M)
  shots['widget first'] = buildWidget(null, NOW)
  add('live ', { cache: cal('ok', [event('Standup nhóm Mobile', -5, 15), event('1:1 với chị Lan', 85, 30)]) }, ['calendar'])
  add('free ', { cache: cal('ok') }, ['calendar'])
  add('loading ', { cache: cal('loading') }, ['calendar'])
  add('asking ', { cache: cal('undecided') }, ['calendar'])
  add('denied ', { cache: cal('denied') }, ['calendar'])
  add('cal error ', { cache: cal('error') }, ['calendar'])
  add('confirm ', { cache, confirm: 'lock' }, ['control'])
  add('confirm sleep ', { cache, confirm: 'display_sleep' }, ['control'])
  add('muted ', { cache: { ...cache, audio: { volume: 44, muted: true } }, sending: 'control' }, ['control'])
  add('sending ', { cache, sending: 'note' }, ['notes'])
  add('empty ', { cache: { ...cache, jobs: [], lists: [] } }, ['jobs', 'lists'])
  add('error ', { cache, error: { error: 'unreachable', detail: 'timeout' }, errors: 4, ms: 10000, total: 10400 }, ['jobs', 'connection'])
  add('first ', { cache: null, error: { error: 'no_config', detail: '' }, errors: 1 }, ['jobs', 'calendar', 'control', 'lists', 'connection'])
  add('loading ', { cache: null, busy: true }, ['jobs'])
  shots.list = buildList(lists[0])
  shots['list notes'] = buildList(lists[1])
  shots['list empty'] = buildList(lists[3])
  shots['list gone'] = buildList(undefined)
  shots.settings = buildSettings(settings)
  return shots
}
