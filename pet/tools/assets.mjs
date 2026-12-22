// Images of the pet app, drawn from SVG: node ../design/make-assets.mjs pet
// The pet is an original round cat-bird ("Bông"): 3 growth stages x 6 moods x 2 frames.
import { mkdirSync } from 'node:fs'

export const theme = { from: '#fb923c', to: '#facc15', glow: '#f59e0b' }

const MOODS = ['happy', 'normal', 'sleepy', 'sad', 'excited', 'sleeping']
const INK = '#2a1500'
const CHEEK = '#ff8f7a'
const CALM = '#8fb8ff'

// ---- Face parts, centred on (fx, fy) ----

const eyePair = (fx, fy, draw) => draw(fx - 24, fy) + draw(fx + 24, fy)
const dot = (x, y, rx, ry) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${INK}"/>`
const shine = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`
const line = (d, w = 4) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const cheeks = (fx, fy) => [-38, 38].map((dx) => `<ellipse cx="${fx + dx}" cy="${fy + 14}" rx="9" ry="6" fill="${CHEEK}" opacity="0.65"/>`).join('')
const catMouth = (fx, fy) => line(`M${fx - 8} ${fy + 15}q4 5 8 0q4 5 8 0`, 3)
const star = (x, y, r, color = '#fff6c8') =>
  `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="${color}"/>`
const zee = (x, y, s, opacity = 1) =>
  `<path d="M${x} ${y}h${s}l${-s} ${s}h${s}" fill="none" stroke="${CALM}" stroke-width="${Math.max(3, s / 5)}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}"/>`

function face(mood, frame, fx, fy) {
  if (mood === 'happy') {
    return eyePair(fx, fy, (x, y) => line(`M${x - 8} ${y + 3}q8 -11 16 0`))
      + `<path d="M${fx - 11} ${fy + 11}q11 15 22 0z" fill="${INK}"/>` + cheeks(fx, fy)
  }
  if (mood === 'excited') {
    return eyePair(fx, fy, (x, y) => dot(x, y, 10, 10) + shine(x + 3, y - 4, 3.5) + shine(x - 3, y + 4, 1.6))
      + `<path d="M${fx - 13} ${fy + 12}h26q0 18 -13 18q-13 0 -13 -18z" fill="${INK}"/>`
      + `<ellipse cx="${fx}" cy="${fy + 25}" rx="7" ry="4" fill="${CHEEK}"/>` + cheeks(fx, fy)
  }
  if (mood === 'sleepy') {
    const eyes = frame
      ? eyePair(fx, fy, (x, y) => line(`M${x - 8} ${y + 1}h16`))
      : eyePair(fx, fy, (x, y) => line(`M${x - 8} ${y}h16`, 3.5) + `<path d="M${x - 7} ${y}q7 8 14 0z" fill="${INK}"/>`)
    return eyes + (frame ? dot(fx, fy + 20, 7, 9) : dot(fx, fy + 18, 4, 3))
  }
  if (mood === 'sad') {
    return eyePair(fx, fy, (x, y) => dot(x, y + 2, 6, 8) + shine(x + 2, y - 1, 2.4))
      + line(`M${fx - 33} ${fy - 13}l13 -4`, 3.5) + line(`M${fx + 33} ${fy - 13}l-13 -4`, 3.5)
      + line(`M${fx - 8} ${fy + 21}q8 -7 16 0`, 3.5)
      + (frame ? `<path d="M${fx - 33} ${fy + 12}q-5 8 0 11q5 -3 0 -11z" fill="${CALM}"/>` : '')
  }
  if (mood === 'sleeping') {
    return eyePair(fx, fy, (x, y) => line(`M${x - 8} ${y}q8 7 16 0`)) + dot(fx, fy + 16, 3.5, 2.5)
      + cheeks(fx, fy - 2)
  }
  // normal: blinks on the second frame
  const eyes = frame
    ? eyePair(fx, fy, (x, y) => line(`M${x - 7} ${y + 1}h14`))
    : eyePair(fx, fy, (x, y) => dot(x, y, 6.5, 9) + shine(x + 2, y - 3, 2.5))
  return eyes + catMouth(fx, fy)
}

// ---- The whole pet on a 200x200 canvas ----

function creature(stage, mood, frame, { silhouette = false } = {}) {
  const fill = silhouette ? '#3a3a42' : 'url(#body)'
  const dark = silhouette ? '#3a3a42' : '#f97316'
  const wing = silhouette ? '#3a3a42' : '#f59e0b'
  const fx = 100
  const fy = 114
  const parts = []
  if (stage >= 1) {
    // Tail behind the body
    parts.push(`<path d="M150 158q38 -4 30 -44" fill="none" stroke="${dark}" stroke-width="13" stroke-linecap="round"/>`)
    // Cat ears
    for (const s of [1, -1]) {
      const x = (v) => 100 + s * v
      parts.push(`<path d="M${x(-50)} 92L${x(-48)} 44L${x(-14)} 70Z" fill="${fill}" stroke="${silhouette ? '#3a3a42' : '#fbbf24'}" stroke-width="8" stroke-linejoin="round"/>`)
      if (!silhouette) parts.push(`<path d="M${x(-42)} 82L${x(-41)} 58L${x(-24)} 71Z" fill="${CHEEK}" opacity="0.8"/>`)
    }
  }
  // Wings and feet
  for (const s of [1, -1]) {
    const lift = mood === 'excited' && frame ? -18 : 0
    parts.push(`<ellipse cx="${100 + s * 68}" cy="${132 + lift / 2}" rx="13" ry="21" fill="${wing}" transform="rotate(${s * (22 - lift)} ${100 + s * 68} ${132 + lift / 2})"/>`)
    parts.push(`<ellipse cx="${100 + s * 24}" cy="182" rx="15" ry="7" fill="${dark}"/>`)
  }
  parts.push(`<ellipse cx="100" cy="122" rx="70" ry="62" fill="${fill}"/>`)
  if (!silhouette) parts.push('<ellipse cx="100" cy="146" rx="40" ry="31" fill="#fff0c4" opacity="0.85"/>')
  if (stage === 0) {
    // A baby feather on top
    parts.push(`<path d="M98 62q-10 -16 4 -24q-2 12 9 14" fill="none" stroke="${dark}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`)
  }
  if (stage === 2) {
    // Scarf and a little sprout
    const scarf = silhouette ? '#3a3a42' : '#2fd6c3'
    parts.push(`<path d="M44 148q56 26 112 0" fill="none" stroke="${scarf}" stroke-width="12" stroke-linecap="round"/>`)
    parts.push(`<path d="M128 156l10 26l12 -6l-8 -22z" fill="${scarf}"/>`)
    const leaf = silhouette ? '#3a3a42' : '#7ed957'
    parts.push(`<path d="M100 61v-14" stroke="${leaf}" stroke-width="4" stroke-linecap="round"/><path d="M100 50q-16 -12 -22 2q12 8 22 -2z" fill="${leaf}"/><path d="M100 48q14 -14 22 -2q-10 10 -22 2z" fill="${leaf}"/>`)
  }
  if (!silhouette) parts.push(face(mood, frame, fx, fy))

  // How the body moves between the two frames
  const scale = stage === 0 ? 0.82 : 1
  let move = ''
  if (mood === 'happy' && frame) move = 'translate(0 -6)'
  if (mood === 'excited' && frame) move = 'translate(0 -12)'
  if (['normal', 'sad', 'sleepy'].includes(mood) && frame) move = 'translate(100 188) scale(1.02 0.97) translate(-100 -188)'
  if (mood === 'sleeping') move = `translate(100 188) scale(${frame ? '1.1 0.86' : '1.08 0.89'}) translate(-100 -188)`
  if (mood === 'sad') move += ' translate(0 3)'
  const body = `<g transform="translate(100 188) scale(${scale}) translate(-100 -188) ${move}">${parts.join('')}</g>`

  const extra = []
  if (mood === 'excited') {
    extra.push(frame ? star(30, 54, 11) + star(172, 82, 8) + star(160, 30, 6) : star(26, 84, 8) + star(170, 50, 11) + star(44, 36, 6))
  }
  if (mood === 'sleeping' && !silhouette) {
    extra.push(frame ? zee(146, 40, 16) + zee(168, 16, 10, 0.7) : zee(140, 50, 14) + zee(162, 26, 10, 0.7))
  }
  const shadow = `<ellipse cx="100" cy="190" rx="${mood === 'excited' && frame ? 40 : 54}" ry="6" fill="#26262c"/>`
  return `<defs><linearGradient id="body" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${theme.to}"/><stop offset="1" stop-color="${theme.from}"/></linearGradient></defs>
    ${shadow}${body}${extra.join('')}`
}

const scaled = (size, body) => `<g transform="scale(${size / 200})">${body}</g>`

// ---- Small faces for the 7-day chart, on a 40x40 canvas ----

function miniFace(mood) {
  const eye = (draw) => draw(13.5, 19) + draw(26.5, 19)
  const ln = (d, w = 2.4) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round"/>`
  const faces = {
    happy: eye((x, y) => ln(`M${x - 3.5} ${y + 1.5}q3.5 -5 7 0`)) + `<path d="M15.5 25q4.5 6 9 0z" fill="${INK}"/>`,
    normal: eye((x, y) => `<ellipse cx="${x}" cy="${y}" rx="2.3" ry="3.1" fill="${INK}"/>`) + ln('M17 25.5q1.5 2 3 0q1.5 2 3 0', 1.8),
    sleepy: eye((x, y) => ln(`M${x - 3.5} ${y}h7`, 2)) + `<ellipse cx="20" cy="27" rx="2" ry="1.6" fill="${INK}"/>`,
    sad: eye((x, y) => `<ellipse cx="${x}" cy="${y + 1}" rx="2.2" ry="2.9" fill="${INK}"/>`) + ln('M16.5 28q3.5 -3.5 7 0'),
    excited: eye((x, y) => `<circle cx="${x}" cy="${y}" r="3.6" fill="${INK}"/><circle cx="${x + 1.2}" cy="${y - 1.4}" r="1.2" fill="#fff"/>`)
      + `<path d="M15 24.5h10q0 7 -5 7q-5 0 -5 -7z" fill="${INK}"/>`,
    sleeping: eye((x, y) => ln(`M${x - 3.5} ${y}q3.5 3 7 0`)) + `<ellipse cx="20" cy="26" rx="1.5" ry="1.1" fill="${INK}"/>`,
  }
  return `<defs><linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${theme.to}"/><stop offset="1" stop-color="${theme.from}"/></linearGradient></defs>
    <path d="M5 16L5.5 3.5L15 9ZM35 16L34.5 3.5L25 9Z" fill="#fbbf24" stroke="#fbbf24" stroke-width="2.5" stroke-linejoin="round"/>
    <ellipse cx="20" cy="22" rx="17" ry="15.5" fill="url(#m)"/>${faces[mood]}`
}

// ---- Line icons of the factors, 24x24 ----

const ICONS = {
  step: '<ellipse cx="8" cy="7.5" rx="3" ry="4.5"/><circle cx="8" cy="15.5" r="1.8"/><ellipse cx="16" cy="10.5" rx="3" ry="4.5"/><circle cx="16" cy="18.5" r="1.8"/>',
  sleep: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z"/>',
  stand: '<circle cx="12" cy="4.5" r="2"/><path d="M12 8v7M7.5 11h9M12 15l-3 6.5M12 15l3 6.5"/>',
  food: '<path d="M3.5 12h17a8.5 8.5 0 0 1-17 0zM9 3.5c-1.2 1.5 1.2 2.5 0 4.5M14.5 3.5c-1.2 1.5 1.2 2.5 0 4.5"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="M4.5 7.5c4.5 1 10.5 5 12 13M9 3.3c3.5 2.5 7.5 7 11.8 7.5M3.2 14c3 0 6 2.5 7.5 7"/>',
}
const icon = (body, size, color) =>
  `<g transform="scale(${size / 24})" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</g>`

function launcherIcon() {
  // The happy pet in cream on the app's gradient
  return `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${theme.to}"/><stop offset="1" stop-color="${theme.from}"/></linearGradient></defs>
    <circle cx="124" cy="124" r="124" fill="url(#g)"/>
    <path d="M58 118L60 52L104 84ZM190 118L188 52L144 84Z" fill="#fff3d6" stroke="#fff3d6" stroke-width="10" stroke-linejoin="round"/>
    <ellipse cx="124" cy="140" rx="80" ry="70" fill="#fff3d6"/>
    <g transform="translate(24 20)">${face('happy', 0, 100, 112)}</g>`
}

export default async function (dir, _theme, kit) {
  for (const sub of ['pet', 'mini', 'stage']) mkdirSync(`${dir}/${sub}`, { recursive: true })
  const jobs = []
  for (const stage of [0, 1, 2]) {
    for (const mood of MOODS) {
      for (const frame of [0, 1]) jobs.push(kit.svg(`${dir}/pet/s${stage}_${mood}_${frame}.png`, 200, 200, creature(stage, mood, frame)))
    }
    jobs.push(kit.svg(`${dir}/stage/${stage}.png`, 96, 96, scaled(96, creature(stage, 'happy', 0))))
    jobs.push(kit.svg(`${dir}/stage/${stage}_locked.png`, 96, 96, scaled(96, creature(stage, 'normal', 0, { silhouette: true }))))
  }
  for (const mood of MOODS) jobs.push(kit.svg(`${dir}/mini/${mood}.png`, 40, 40, miniFace(mood)))
  for (const [name, body] of Object.entries(ICONS)) jobs.push(kit.svg(`${dir}/ic_${name}.png`, 32, 32, icon(body, 32, theme.to)))
  jobs.push(kit.svg(`${dir}/icon.png`, 248, 248, launcherIcon()))
  jobs.push(kit.tap(dir, 'tap_full', 390, 450, 86))
  await Promise.all(jobs)
}
