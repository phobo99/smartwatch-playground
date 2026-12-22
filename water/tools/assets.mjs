// Images of this app, drawn by ../design/make-assets.mjs water
export const theme = { from: '#5ee7ff', to: '#3b82f6', glow: '#2f8fe8' }

const line = (body) => `<g fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</g>`
// 24x24 line icons
const OWN = {
  glass: line('<path d="M5 3.5h14l-1.6 16a1.8 1.8 0 0 1-1.8 1.5H8.4a1.8 1.8 0 0 1-1.8-1.5z"/><path d="M6 9.5c2-1 4-1 6 0s4 1 6 0"/>'),
  sun: line('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>'),
  drop: line('<path d="M12 2.8c3.6 4.3 6.5 8 6.5 11.4a6.5 6.5 0 0 1-13 0c0-3.4 2.9-7.1 6.5-11.4z"/><path d="M9 15a3 3 0 0 0 3 3"/>'),
}

const ownIcon = (kit, file, name, size, color) =>
  kit.svg(file, size, size, `<g transform="scale(${size / 24})" stroke="${color}">${OWN[name]}</g>`)

const launcher = (kit, file, { from, to }) => kit.svg(file, 248, 248,
  `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>
  <circle cx="124" cy="124" r="124" fill="url(#g)"/><g transform="translate(58 58) scale(5.5)" stroke="#fff">${OWN.drop}</g>`)

export default async function (dir, t, kit) {
  await Promise.all([
    kit.ring(`${dir}/ring.png`, 260, 20, t.from, t.to),
    kit.tap(dir, 'tap_full', 390, 450, 86), kit.tap(dir, 'tap_col', 45, 190, 14), kit.tap(dir, 'tap_tile', 155, 144, 26),
    kit.icon(`${dir}/ic_target.png`, 'target', 40, t.from), kit.icon(`${dir}/ic_bell.png`, 'bell', 40, t.from),
    ownIcon(kit, `${dir}/ic_glass.png`, 'glass', 40, t.from), ownIcon(kit, `${dir}/ic_sun.png`, 'sun', 40, t.from),
    launcher(kit, `${dir}/icon.png`, t),
  ])
}
