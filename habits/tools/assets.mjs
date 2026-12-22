// Images of this app, drawn by design/make-assets.mjs.
export const theme = { from: '#34d399', to: '#a3e635', glow: '#2fbf7a' }

const ACC = '#a3e635'
const INK = '#06210f'
const DIM = '#9a9aa2'

// 24x24 line icons; the stroke colour is added when drawn.
const ICONS = {
  book: '<path d="M3.5 5h5.5a3 3 0 0 1 3 3v12a2.2 2.2 0 0 0-2.2-2.2H3.5zM20.5 5H15a3 3 0 0 0-3 3v12a2.2 2.2 0 0 1 2.2-2.2h6.3z"/>',
  dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
  english: '<path d="M4 4.5h16v11.5H9.5L4 20.5z"/><path d="M9.3 13.5l2.7-6.5 2.7 6.5M10.2 11.5h3.6"/>',
  lotus: '<circle cx="12" cy="5" r="2.2"/><path d="M12 9.5v5M6.5 12.5l5.5 2 5.5-2M4 19.5c2.5-2 5-3 8-3s5.5 1 8 3"/>',
  walk: '<circle cx="13" cy="4.5" r="2"/><path d="M10 21l2.5-6.5L15 17v4M8 12l2.5-4.5h3L16 11l3 1M12.5 14.5L13.5 7.5"/>',
  drop: '<path d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z"/>',
  bolt: '<path d="M13 2.5L4.5 13.5H12l-1 8 8.5-11H12z"/>',
  nophone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M3.5 3.5l17 17"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  pen: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zM13.5 6.5l4 4"/>',
  pill: '<rect x="2.8" y="8.2" width="18.4" height="7.6" rx="3.8" transform="rotate(-45 12 12)"/><path d="M8.6 8.6l6.8 6.8"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  list: '<path d="M9.5 6h10.5M9.5 12h10.5M9.5 18h10.5M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  bell: '<path d="M18 9a6 6 0 0 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 15 18 9M10 20.5a2.3 2.3 0 0 0 4 0"/>',
  ring: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12.3l2.7 2.7L16.3 9.3"/>',
}

const line = (name, color, width = 2) =>
  `<g fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</g>`

export default async function (dir, t, kit) {
  const icon = (file, name, size, color) => kit.svg(`${dir}/${file}.png`, size, size, `<g transform="scale(${size / 24})">${line(name, color)}</g>`)
  const gradient = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${t.from}"/><stop offset="1" stop-color="${t.to}"/></linearGradient></defs>`
  const card = (file, w, h, on) => kit.svg(`${dir}/${file}.png`, w, h,
    `${on ? gradient : ''}<rect width="${w}" height="${h}" rx="22" fill="${on ? 'url(#g)' : '#17171b'}"/>`)
  const habits = ['book', 'dumbbell', 'english', 'lotus', 'walk', 'drop', 'bolt', 'nophone', 'moon', 'sun', 'pen', 'pill']
  await Promise.all([
    ...habits.flatMap((n) => [icon(`hb_${n}_acc`, n, 36, ACC), icon(`hb_${n}_ink`, n, 36, INK)]),
    icon('ic_check_ink', 'check', 28, INK), icon('ic_check_acc', 'check', 28, ACC), icon('ic_plus_dim', 'plus', 28, DIM),
    icon('ic_plus_acc', 'plus', 36, ACC),
    ...['list', 'bell', 'book'].map((n) => icon(`ic_${n}`, n, 40, ACC)),
    card('tile_off', 155, 104, false), card('tile_on', 155, 104, true),
    card('wide_off', 318, 104, false), card('wide_on', 318, 104, true),
    kit.tap(dir, 'tap_tile', 155, 104, 22), kit.tap(dir, 'tap_wide', 318, 104, 22),
    kit.tap(dir, 'tap_row', 318, 60, 18), kit.tap(dir, 'tap_item', 318, 70, 20),
    kit.tap(dir, 'tap_menu', 155, 144, 26), kit.tap(dir, 'tap_menu_wide', 318, 144, 26),
    kit.tap(dir, 'tap_full', 390, 450, 86),
    kit.svg(`${dir}/icon.png`, 248, 248,
      `${gradient}<circle cx="124" cy="124" r="124" fill="url(#g)"/><g transform="translate(46 46) scale(6.5)">${line('ring', '#fff', 2.2)}</g>`),
  ])
}
