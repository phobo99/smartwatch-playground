// Images of Mac Link, drawn by design/make-assets.mjs.
export const theme = { from: '#94a3b8', to: '#818cf8', glow: '#6366f1' }

const line = (body) => `<g fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</g>`
const speaker = '<path d="M3.5 9.5h3.5l5-4v13l-5-4H3.5z"/>'
// 24x24 line icons; the colour is added when drawn.
const ICONS = {
  ok: line('<circle cx="12" cy="12" r="9.5"/><path d="M7.5 12.5l3 3 6-6.5"/>'),
  fail: line('<circle cx="12" cy="12" r="9.5"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7"/>'),
  lock: line('<rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2.5"/>'),
  display: line('<rect x="2.5" y="3.5" width="19" height="13" rx="2"/><path d="M8.5 20.5h7M12 16.5v4M14.5 7.5a3 3 0 1 0 1.8 4.6 2.5 2.5 0 0 1-1.8-4.6z"/>'),
  mute: line(`${speaker}<path d="M16 9.5l5 5M21 9.5l-5 5"/>`),
  sound: line(`${speaker}<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>`),
  play: line('<path d="M4 5.5v13l8-6.5z"/><path d="M15.5 5.5v13M20 5.5v13"/>'),
  vol_down: line(`${speaker}<path d="M15.5 12h6"/>`),
  vol_up: line(`${speaker}<path d="M15.5 12h6M18.5 9v6"/>`),
  call: line('<path d="M5 3.5h3.5l2 5-2.5 1.5a11 11 0 0 0 6 6l1.5-2.5 5 2V19a2 2 0 0 1-2 2A16.5 16.5 0 0 1 3 5.5a2 2 0 0 1 2-2z"/><path d="M14.5 3.5a6 6 0 0 1 6 6M14.5 7a2.5 2.5 0 0 1 2.5 2.5"/>'),
  pr: line('<circle cx="6" cy="5.5" r="2.5"/><circle cx="6" cy="18.5" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M6 8v8M18 16V9.5A3.5 3.5 0 0 0 14.5 6H11.5M14 3l-3 3 3 3"/>'),
  cart: line('<path d="M2.5 3.5h3l2.5 12h11l2-8.5H6.5"/><circle cx="9.5" cy="20" r="1.5"/><circle cx="17.5" cy="20" r="1.5"/>'),
  idea: line('<path d="M9 17.5h6M10 21h4M12 2.5a6.5 6.5 0 0 0-4 11.6c.6.5 1 1.3 1 2.1v1.3h6v-1.3c0-.8.4-1.6 1-2.1a6.5 6.5 0 0 0-4-11.6z"/>'),
  box: line('<circle cx="12" cy="12" r="9.5"/>'),
  checked: '<circle cx="12" cy="12" r="10.5" fill="currentColor" stroke="none"/><path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="#000" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  mac: line('<rect x="4" y="5" width="16" height="11" rx="1.8"/><path d="M2 19h20"/><path d="M12 8.5v4M10 10.5h4" stroke-width="1.6"/>'),
}

const icon = (kit, file, name, size, color) =>
  kit.svg(file, size, size, `<g transform="scale(${size / 24})" stroke="${color}" color="${color}">${ICONS[name]}</g>`)

export default async function (dir, t, kit) {
  const soft = '#a5b4fc'
  const colors = { ok: '#4be0b0', fail: '#ff5a5f', box: '#9a9aa2', checked: t.to }
  await Promise.all([
    kit.tap(dir, 'tap_row', 340, 72, 20), kit.tap(dir, 'tap_item', 340, 76, 20), kit.tap(dir, 'tap_set', 340, 84, 20),
    kit.tap(dir, 'tap_ctl', 158, 84, 22), kit.tap(dir, 'tap_tile', 158, 130, 26), kit.tap(dir, 'tap_full', 390, 450, 86),
    ...['ok', 'fail', 'lock', 'display', 'mute', 'sound', 'play', 'vol_down', 'vol_up', 'box', 'checked']
      .map((n) => icon(kit, `${dir}/ic_${n}.png`, n, 32, colors[n] || soft)),
    ...['call', 'pr', 'cart', 'idea'].map((n) => icon(kit, `${dir}/ic_${n}.png`, n, 40, soft)),
    kit.svg(`${dir}/icon.png`, 248, 248,
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${t.from}"/><stop offset="1" stop-color="${t.to}"/></linearGradient></defs>
      <circle cx="124" cy="124" r="124" fill="url(#g)"/><g transform="translate(58 58) scale(5.5)" stroke="#fff">${ICONS.mac}</g>`),
  ])
}
