// Pure functions that turn the pet into draw operations for draw.js:
// { type: text | rect | image | tap | button, ...position, action? }
// Design size 390x450, corner radius 86.
import {
  daysTogether, duration, lastDays, MOOD_TEXT, moodOf, NAME, progressOf, restAverage, STAGES, thousands, today, weekday,
} from './pet.js'

export const COLOR = {
  main: 0xffffff, dim: 0x9a9aa2, accent: 0xfbac2c, from: 0xfb923c, to: 0xfacc15, red: 0xff5a5f,
  row: 0x17171b, track: 0x2a2a30, ink: 0x2a1500, press: 0x4a4a52, calm: 0x8fb8ff,
}
export const SCREEN_H = 450
export const SCREENS = 4
export const PET = 200

const X = 36
const W = 318
const DAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
const MOOD_COLOR = { happy: COLOR.to, normal: COLOR.main, sleepy: COLOR.calm, sad: COLOR.calm, excited: COLOR.from, sleeping: COLOR.calm }

const text = (value, y, h, size, color, extra) =>
  ({ type: 'text', x: X, y, w: W, h, text: `${value}`, size, color, align: 'left', ...extra })
const center = (value, y, h, size, color, extra) => text(value, y, h, size, color, { align: 'center', ...extra })
const rect = (x, y, w, h, color, radius) => ({ type: 'rect', x, y, w, h, color, radius })
const button = (value, x, y, w, h, action, on) => ({ type: 'button', x, y, w, h, text: value, action, on: !!on })
const image = (src, x, y, w, h) => ({ type: 'image', src, x, y, w, h })
const glow = image('glow', 0, 0, 390, 230)
const title = (value) => center(value, 22, 38, 25, COLOR.main, { bold: true })

function bar(x, y, w, h, part, color) {
  const width = Math.round(w * Math.min(1, Math.max(0, part)))
  return [rect(x, y, w, h, COLOR.track, h / 2), ...(width > 0 ? [rect(x, y, Math.max(h, width), h, color, h / 2)] : [])]
}

// 8000 -> 8k, 7500 -> 7,5k
const kilo = (n) => (n >= 1000 ? `${Math.round(n / 100) / 10}k`.replace('.', ',') : `${n}`)

export const petImage = (stage, mood, frame) => `pet/s${stage}_${mood}_${frame}`

// ---- The pet: first screen of the page, and the swipe widget ----

export function buildPet(s, now, frame, isWidget) {
  const { mood, reason } = moodOf(s, now)
  const { level, stage } = progressOf(s, now)
  const night = mood === 'sleeping'
  const top = isWidget ? 58 : 62
  return [
    glow,
    center(`${NAME} · cấp ${level}`, 22, 36, isWidget ? 22 : 24, isWidget ? COLOR.dim : COLOR.main, { bold: !isWidget }),
    image(petImage(stage, mood, frame), 95, top, PET, PET),
    center(MOOD_TEXT[mood], top + PET + 2, 38, 26, MOOD_COLOR[mood], { bold: true }),
    center(reason, top + PET + 42, 60, 20, COLOR.dim, { x: 50, w: 290, wrap: true }),
    ...(isWidget ? [{ type: 'tap', src: 'tap_full', x: 0, y: 0, w: 390, h: 450, action: { open: 'page/index' } }]
      : night ? [center('vuốt lên để xem ngày hôm nay', 372, 30, 18, COLOR.dim)]
        : [button('Cho ăn', 40, 366, 150, 62, { care: 'feed' }, true), button('Chơi', 200, 366, 150, 62, { care: 'play' })]),
  ]
}

// ---- Today: why the pet feels this way ----

const ROW_H = 60

function factorRow(icon, label, value, part, y, missing) {
  return [
    image(`ic_${icon}`, X, y + 6, 32, 32),
    text(label, y, 34, 20, COLOR.main, { x: X + 44, w: 130 }),
    text(value, y, 34, 20, missing ? COLOR.dim : COLOR.main, { x: X + 150, w: W - 150, align: 'right', bold: !missing }),
    ...bar(X + 44, y + 38, W - 44, 8, missing ? 0 : part, part >= 1 ? COLOR.to : COLOR.from),
  ]
}

function todayOps(s, now) {
  const r = today(s, now)
  const avg = restAverage(s, now)
  const restLine = r.rest
    ? `Nhịp tim nghỉ ${r.rest}${avg ? ` · thường ${Math.round(avg)}` : ''}`
    : 'Chưa có nhịp tim nghỉ'
  return [
    title('Hôm nay'),
    ...factorRow('step', 'Bước chân', `${thousands(r.steps)} / ${kilo(r.goal)}`, r.steps / r.goal, 70),
    ...factorRow('sleep', 'Giấc ngủ', r.sleep === null ? 'chưa có' : duration(r.sleep), (r.sleep || 0) / 420, 70 + ROW_H, r.sleep === null),
    ...factorRow('stand', 'Đứng dậy', r.stand === null ? 'chưa có' : `${r.stand}/${r.standGoal} giờ`,
      (r.stand || 0) / r.standGoal, 70 + 2 * ROW_H, r.stand === null),
    ...factorRow('food', 'Bữa ăn', `${r.meals.length} bữa`, r.meals.length / 3, 70 + 3 * ROW_H),
    ...factorRow('play', 'Nghỉ chơi', `${r.plays.length} lần`, r.plays.length / 3, 70 + 4 * ROW_H),
    center(restLine, 374, 30, 19, COLOR.dim),
  ]
}

// ---- 7 days ----

const CHART = { top: 76, base: 300, col: 45, x: 37 }

function weekOps(s, now) {
  const days = lastDays(s, now, 7)
  const key = days[6].day
  const known = days.filter((d) => d.record)
  const avgSteps = known.length ? known.reduce((sum, d) => sum + d.record.steps, 0) / known.length : 0
  const slept = known.filter((d) => d.record.sleep)
  const avgSleep = slept.length ? slept.reduce((sum, d) => sum + d.record.sleep, 0) / slept.length : null
  const chart = days.flatMap((d, i) => {
    const x = CHART.x + i * CHART.col
    const cell = { x, w: CHART.col }
    const h = d.score === null ? 0 : Math.max(8, Math.round(((CHART.base - CHART.top - 50) * d.score) / 100))
    return [
      rect(x + 10, CHART.base - Math.max(4, h), 25, Math.max(4, h), d.score === null ? COLOR.track : d.score >= 65 ? COLOR.to : COLOR.from, h ? 8 : 2),
      d.mood ? image(`mini/${d.mood}`, x + 2, CHART.base - h - 46, 40, 40)
        : center('·', CHART.base - 46, 40, 24, COLOR.dim, cell),
      center(DAYS[weekday(d.day)], CHART.base + 6, 30, 19, d.day === key ? COLOR.main : COLOR.dim, cell),
    ]
  })
  return [
    title('7 ngày'),
    ...chart,
    center(known.length ? `TB ${thousands(avgSteps)} bước/ngày` : 'Chưa có ngày nào', 346, 30, 20, COLOR.main),
    center(avgSleep ? `ngủ ${duration(avgSleep)}` : 'chưa có dữ liệu ngủ', 376, 30, 19, COLOR.dim),
  ]
}

// ---- Growing up ----

function growOps(s, now) {
  const p = progressOf(s, now)
  const stageX = [39, 147, 255]
  return [
    title('Lớn lên'),
    center(`Cấp ${p.level}`, 60, 52, 40, COLOR.to, { bold: true }),
    ...bar(50, 118, 290, 14, (p.xp - p.from) / (p.to - p.from), COLOR.from),
    center(`${p.xp - p.from}/${p.to - p.from} XP · hôm nay +${p.today}`, 138, 30, 19, COLOR.dim),
    ...STAGES.flatMap((st, i) => {
      const open = i <= p.stage
      const cell = { x: stageX[i] - 6, w: 108 }
      return [
        rect(stageX[i], 178, 96, 96, i === p.stage ? COLOR.track : COLOR.row, 24),
        image(open ? `stage/${i}` : `stage/${i}_locked`, stageX[i], 178, 96, 96),
        center(st.name, 280, 30, 18, open ? COLOR.main : COLOR.dim, { ...cell, bold: i === p.stage }),
        center(`cấp ${st.level}`, 308, 26, 17, COLOR.dim, cell),
      ]
    }),
    center(p.nextStage ? `Lớn thêm ở cấp ${p.nextStage}` : `${NAME} đã lớn hẳn rồi`, 344, 30, 20, COLOR.main),
    center(`Bên nhau ${daysTogether(s, now)} ngày`, 376, 30, 19, COLOR.dim),
  ]
}

// Puts screens under each other, with page dots on the right edge.
function stack(screens) {
  const top = 225 - screens.length * 9 + 5
  return screens.flatMap((ops, i) => [
    ...(i ? [glow] : []),
    ...ops,
    ...screens.map((_, n) => rect(376, top + n * 18, 8, 8, n === i ? COLOR.accent : COLOR.track, 4)),
  ].map((op) => ({ ...op, y: op.y + i * SCREEN_H })))
}

export const buildMain = (s, now, frame) =>
  stack([buildPet(s, now, frame), todayOps(s, now), weekOps(s, now), growOps(s, now)])
