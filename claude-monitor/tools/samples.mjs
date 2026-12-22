// One example of every screen and state, built with the real view code. Used by design/mockups.mjs.
import { parseSettings } from '../utils/settings.js'
import { buildDetail, buildScreens, buildSettings, buildWidget } from '../utils/view.js'

const M = 60000
const H = 60 * M
const NOW = new Date(2026, 11, 21, 15, 20).getTime()

const timeline = [['r', 95], ['w', 80], ['r', 74], ['d', 61], ['r', 40], ['w', 31], ['r', 28], ['w', 2.2]].map(([s, ago]) => [s, NOW - ago * M])
const session = (id, project, state, age, tl) => ({
  id, project, state, age, tl, ts: NOW - age * 1000, waited: 14 * M,
  info: { model: 'Opus 5.5', context: 73.6, cost: 1.234, duration: 65 * M, added: 1120, removed: 88 },
})
const project = (name, turns, minutes, cost, added, removed) => ({ name, turns, minutes, cost, added, removed })
const five = NOW + 100 * M
const cache = {
  diag: { phone: '3.0.2', body: 'object', keys: 'now,usage,chart,today,sessions', watch: 'ok,ms,usage,chart,today,sessions,diag' },
  at: NOW,
  usage: { at: NOW - M, five_hour: { percent: 64, resetsAt: five }, seven_day: { percent: 38, resetsAt: NOW + 50 * H } },
  chart: {
    five_hour: { v: [-1, -1, 3, 5, 5, 9, 14, 18, 22, 25, 31, 33, 33, 38, 44, 47, 52, 55, 60, 64], pace: NOW + 62 * M },
    seven_day: { v: [0, 2, 5, 5, 5, 9, 12, 12, 12, 16, 20, 20, 20, 23, 26, 26, 27, 32, 34, 38], pace: 0 },
  },
  today: {
    turns: 47, sessions: 9, minutes: 218, cost: 23.41, added: 1843, removed: 412, projectCount: 7,
    projects: [
      project('smartwatch-playground', 21, 124, 12.6, 1204, 310), project('api-gateway', 12, 48, 6.05, 410, 62),
      project('dotfiles', 8, 20, 2.9, 96, 31), project('notes', 4, 15, 1.4, 120, 9), project('landing-page', 1, 6, 0.3, 13, 0),
    ],
  },
  sessions: [
    session('a', 'smartwatch-playground', 'waiting', 130, timeline), session('b', 'dotfiles', 'running', 700),
    session('c', 'api-gateway', 'running', 20), session('d', 'notes', 'done', 4000),
  ],
}

const NAMES = ['usage', 'sessions', 'chart 5h', 'chart 7d', 'today', 'projects', 'connection']

export function samples() {
  const settings = parseSettings('')
  const shots = {}
  const cut = (ops, i) => ops.filter((op) => Math.floor(op.y / 450) === i).map((op) => ({ ...op, y: op.y - i * 450 }))
  const add = (prefix, state, only = NAMES) => {
    const ops = buildScreens({ settings, errors: 0, ...state }, NOW)
    only.forEach((name) => { shots[`${prefix}${name}`] = cut(ops, NAMES.indexOf(name)) })
  }
  const withUsage = (percent, week) => ({
    ...cache,
    usage: { ...cache.usage, five_hour: { percent, resetsAt: five }, seven_day: { percent: week, resetsAt: NOW + 50 * H } },
  })

  add('', { cache, ms: 18, total: 412 })
  const detail = buildDetail(cache.sessions[0], NOW, NOW)
  shots.detail = cut(detail, 0)
  shots.timeline = cut(detail, 1)
  shots.widget = buildWidget(cache, NOW + 5 * M)
  shots['widget first'] = buildWidget(null, NOW)
  shots['widget no usage'] = buildWidget({ ...cache, usage: null, sessions: cache.sessions.slice(1) }, NOW)
  shots['widget reset'] = buildWidget(cache, NOW + 2 * H)
  add('full ', { cache: withUsage(100, 93) }, ['usage'])
  add('zero ', { cache: withUsage(0, 1) }, ['usage'])
  add('error ', { cache, error: { error: 'unreachable', detail: 'timeout' }, errors: 4, ms: 10000, total: 10400 }, ['usage', 'connection'])
  add('first ', { cache: null, error: { error: 'no_config', detail: '' }, errors: 1 }, ['usage', 'sessions', 'chart 5h', 'today', 'connection'])
  add('loading ', { cache: null, busy: true }, ['usage'])
  shots.settings = buildSettings(settings)
  return shots
}
