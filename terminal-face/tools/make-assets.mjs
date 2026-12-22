// Renders all PNG assets plus the preview icon. Change COLOR and re-run:
//   npm run assets   (macOS only)
// Uses the copy of sharp bundled with the global Zeus CLI.
import { execFileSync, execSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  BAR_LEVELS, BIG, DATE, EDIT_ROW, EDIT_THEME, LUNAR, LUNAR_APP, PROMPT_DATE, PROMPT_STATUS, ROWS,
  SHORTCUT_CELL, SHORTCUTS, SMALL, STAT, STATS, STATUS_ICONS, THEMES, TIME, TIP, WARN,
} from '../utils/layout.js'
import { solarToLunar } from '../utils/lunar.js'

const globalRoot = execSync('npm root -g').toString().trim()
const sharp = createRequire(path.join(globalRoot, '@zeppos/zeus-cli/package.json'))('sharp')

const here = path.dirname(fileURLToPath(import.meta.url))
const out = path.join(here, '../assets/390x450-amazfit-bip-6')
const FONTS = { bold: 'JetBrainsMono-Bold', regular: 'JetBrainsMono-Regular' }
const jobs = []

function add(name, text, cell, color, face = 'regular') {
  jobs.push({ name, text, font: FONTS[face], color, ...cell })
}

for (const { name: t, main, dim, aod } of THEMES) {
  for (let i = 0; i < 10; i++) {
    add(`${t}/big/${i}.png`, String(i), BIG, main, 'bold')
    add(`${t}/aod/${i}.png`, String(i), BIG, aod)
    add(`${t}/small/${i}.png`, String(i), SMALL, main)
  }
  add(`${t}/big/colon.png`, ':', BIG, main, 'bold')
  add(`${t}/aod/colon.png`, ':', BIG, aod)
  for (const [name, text] of [['slash', '/'], ['dot', '.'], ['minus', '-'], ['none', '--']]) {
    add(`${t}/small/${name}.png`, text, SMALL, main)
  }
  for (const [i, d] of ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].entries()) add(`${t}/week/${i + 1}.png`, d, SMALL, main)
  for (const [name, text] of [['lunar', 'ÂL'], ['leap', 'N'], ['prompt_date', '~ $ date'], ['prompt_status', '~ $ status']]) {
    add(`${t}/label/${name}.png`, text, SMALL, dim)
  }
  for (const { label, unit } of STATS) {
    add(`${t}/label/${label}.png`, label, SMALL, dim)
    if (unit) add(`${t}/unit/${label}.png`, unit === '°' || unit === '%' ? unit : `\u00a0${unit}`, SMALL, dim)
  }
  for (let i = 0; i < BAR_LEVELS; i++) add(`${t}/bar/${i}.png`, '#'.repeat(i).padEnd(BAR_LEVELS - 1, '-'), SMALL, dim)
  for (const { text, warn } of STATUS_ICONS) add(`${t}/status/${text.replace('!', '')}.png`, text, SMALL, warn ? WARN : dim)
  for (const { appId, text } of SHORTCUTS) add(`${t}/shortcut/${appId}.png`, text, SHORTCUT_CELL, dim)
}

// Render the text in one macOS call, then read the images back for the preview.
const tmp = await mkdtemp(path.join(tmpdir(), 'terminal-face-'))
const files = new Map()
try {
  jobs.forEach((job, i) => { job.file = path.join(tmp, `${i}.png`) })
  await writeFile(path.join(tmp, 'jobs.json'), JSON.stringify(jobs))
  execFileSync('osascript', [
    '-l', 'JavaScript', path.join(here, 'render-text.jxa.js'),
    path.join(here, 'fonts'), path.join(tmp, 'jobs.json'),
  ])
  for (const job of jobs) files.set(job.name, await readFile(job.file))
} finally {
  await rm(tmp, { recursive: true, force: true })
}

// Compose previews from the same layout the watch uses.
const blank = (w, h) => sharp({ create: { width: w, height: h, channels: 4, background: '#0000' } })
const compose = (layers, w = 390, h = 450, background = '#000') =>
  sharp({ create: { width: w, height: h, channels: 4, background } }).composite(layers).png().toBuffer()
const now = new Date()
const pad = (n) => String(n).padStart(2, '0')
const lunar = solarToLunar(now.getDate(), now.getMonth() + 1, now.getFullYear())

function face(t) {
  const at = (name, left, top) => ({ input: files.get(`${t}/${name}.png`), left, top })
  const row = (set, text, x, y, w) =>
    [...text].map((c, i) => at(`${set}/${c === '.' ? 'dot' : c}`, x + i * w, y))
  const stat = (s, y) => [
    at(`label/${s.label}`, STAT.labelX, y),
    ...row('small', s.sample, STAT.valueX, y, SMALL.w),
    ...(s.unit ? [at(`unit/${s.label}`, STAT.valueX + s.sample.length * SMALL.w, y)] : []),
    ...(s.bar ? [at(`bar/${s.bar}`, STAT.barX, y)] : []),
  ]
  const time = (set, dy = 0) => [
    ...row(set, '14', TIME.hourX, TIME.y - dy, BIG.w),
    at(`${set}/colon`, TIME.colonX, TIME.y - dy),
    ...row(set, '32', TIME.minuteX, TIME.y - dy, BIG.w),
  ]
  const date = [
    at(`week/${now.getDay() || 7}`, DATE.weekX, DATE.y),
    ...row('small', pad(now.getDate()), DATE.dayX, DATE.y, SMALL.w),
    at('small/slash', DATE.slashX, DATE.y),
    ...row('small', pad(now.getMonth() + 1), DATE.monthX, DATE.y, SMALL.w),
  ]
  const normal = (stats, icons = []) => [
    at('label/prompt_date', PROMPT_DATE.x, PROMPT_DATE.y),
    ...icons.map((i) => at(`status/${i.text.replace('!', '')}`, i.x, i.y)),
    ...time('big'), ...date,
    at('label/lunar', LUNAR.labelX, LUNAR.y),
    ...row('small', pad(lunar.day), LUNAR.dayX, LUNAR.y, SMALL.w),
    at('small/slash', LUNAR.slashX, LUNAR.y),
    ...row('small', pad(lunar.month), LUNAR.monthX, LUNAR.y, SMALL.w),
    at('label/prompt_status', PROMPT_STATUS.x, PROMPT_STATUS.y),
    ...stats.flatMap((s, i) => stat(s, ROWS[i].y)),
    ...SHORTCUTS.map((s) => at(`shortcut/${s.appId}`, s.x, s.textY)),
  ]
  return { stat, time, aod: [...time('aod'), ...date], normal }
}

const green = face(THEMES[0].name)
const first = ROWS.map((r) => STATS.find((s) => s.id === r.first))

// Edit screen: what each choice looks like, plus the frames around them.
for (const s of STATS) {
  files.set(`edit/stat_${s.label}.png`, await compose(
    green.stat(s, 0).map((l) => ({ ...l, left: l.left - EDIT_ROW.x })), EDIT_ROW.w, EDIT_ROW.h))
}
for (const t of THEMES) {
  const clock = await compose(face(t.name).time('big'))
  files.set(`edit/theme_${t.name}.png`, await sharp(clock)
    .extract({ left: EDIT_THEME.x, top: EDIT_THEME.y, width: EDIT_THEME.w, height: EDIT_THEME.h }).png().toBuffer())
}
const frame = ({ w, h }, color, dash = '') => sharp(Buffer.from(
  `<svg width="${w}" height="${h}"><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="8" fill="none" stroke="${color}" stroke-width="2" ${dash}/></svg>`,
)).png().toBuffer()
for (const [name, size] of [['theme', EDIT_THEME], ['row', EDIT_ROW]]) {
  files.set(`edit/${name}_on.png`, await frame(size, '#ffffff'))
  files.set(`edit/${name}_off.png`, await frame(size, '#555555', 'stroke-dasharray="6 6"'))
}
files.set('edit/tip.png', await sharp(Buffer.from(
  `<svg width="${TIP.w}" height="${TIP.h}"><rect width="${TIP.w}" height="${TIP.h}" rx="${TIP.h / 2}" fill="#2a2a2a"/></svg>`)).png().toBuffer())

// Invisible tap areas.
for (const [name, { w, h }] of [['row', EDIT_ROW], ['lunar', LUNAR_APP], ...SHORTCUTS.map((s) => [s.appId, s])]) {
  files.set(`tap/${name}.png`, await blank(w, h).png().toBuffer())
}
files.set('icon.png', await sharp(await compose(green.normal(first))).resize(266, 307, { fit: 'fill' }).png().toBuffer())

for (const [name, data] of files) {
  const file = path.join(out, name)
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, data)
}

for (const t of THEMES) {
  const px = await sharp(await compose(face(t.name).aod)).removeAlpha().raw().toBuffer()
  let lit = 0
  for (let i = 0; i < px.length; i += 3) if (px[i] + px[i + 1] + px[i + 2] > 30) lit++
  const percent = (lit / (390 * 450)) * 100
  if (percent > 10) throw new Error(`${t.name}: AOD lights ${percent.toFixed(1)}% of the screen, the limit is 10%`)
}
console.log(`${files.size} assets written`)

// Optional: node tools/make-assets.mjs <dir> also saves a contact sheet there.
if (process.argv[2]) {
  const pick = (...labels) => labels.map((l) => STATS.find((s) => s.label === l))
  const tiles = [
    await compose(green.normal(first)),
    await compose(face('amber').normal(pick('kcal', 'dist', 'sleep'), STATUS_ICONS)),
    await compose(face('white').normal(pick('spo2', 'strs', 'pai'))),
    await compose(face('cyan').normal(pick('temp', 'stand', 'uv'))),
    await compose(green.aod),
    await compose([
      { input: files.get('edit/theme_green.png'), left: EDIT_THEME.x, top: EDIT_THEME.y },
      { input: files.get('edit/theme_on.png'), left: EDIT_THEME.x, top: EDIT_THEME.y },
      ...ROWS.flatMap((r, i) => [`stat_${first[i].label}`, 'row_off']
        .map((n) => ({ input: files.get(`edit/${n}.png`), left: EDIT_ROW.x, top: r.y }))),
    ]),
  ]
  const corners = Buffer.from('<svg width="390" height="450"><path fill="#555" fill-rule="evenodd" d="M0 0H390V450H0Z M86 0H304A86 86 0 0 1 390 86V364A86 86 0 0 1 304 450H86A86 86 0 0 1 0 364V86A86 86 0 0 1 86 0Z"/></svg>')
  const framed = await Promise.all(tiles.map(async (tile, i) => ({
    input: await sharp(tile).composite([{ input: corners }]).png().toBuffer(), left: (i % 3) * 400, top: Math.floor(i / 3) * 460,
  })))
  await writeFile(path.join(process.argv[2], 'terminal.png'), await compose(framed, 1190, 910, '#555'))
}
