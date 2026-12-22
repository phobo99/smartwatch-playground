// Images of Vui, drawn by design/make-assets.mjs.
export const theme = { from: '#a78bfa', to: '#f472b6', glow: '#b06ee8' }

const line = (body) => `<g fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</g>`
// 24x24 line icons.
const ICONS = {
  hourglass: line('<path d="M5 22h14M5 2h14M17 22v-4.2a2 2 0 0 0-.6-1.4L12 12l-4.4 4.4a2 2 0 0 0-.6 1.4V22M7 2v4.2a2 2 0 0 0 .6 1.4L12 12l4.4-4.4a2 2 0 0 0 .6-1.4V2"/>'),
  bowl: line('<path d="M12 21a9 9 0 0 0 9-9H3a9 9 0 0 0 9 9zM7 21h10M19.5 12L22 6M8 3c.6.6.6 1.4 0 2s-.6 1.4 0 2M12 3c.6.6.6 1.4 0 2s-.6 1.4 0 2M16 3c.6.6.6 1.4 0 2s-.6 1.4 0 2"/>'),
  dice: line('<rect x="3" y="3" width="18" height="18" rx="3.5"/><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01" stroke-width="3"/>'),
  question: line('<circle cx="12" cy="12" r="9.5"/><path d="M9.2 9a2.9 2.9 0 0 1 5.6 1c0 1.9-2.8 2.6-2.8 3.6M12 17.2h.01" />'),
}

export default async (dir, t, kit) => {
  const icon = (name, size, color) => kit.svg(`${dir}/ic_${name}.png`, size, size,
    `<g transform="scale(${size / 24})" stroke="${color}">${ICONS[name]}</g>`)
  await Promise.all([
    kit.tap(dir, 'tap_tile', 155, 144, 26),
    kit.tap(dir, 'tap_row', 318, 86, 22),
    kit.tap(dir, 'tap_full', 390, 450, 86),
    ...Object.keys(ICONS).map((name) => icon(name, 40, t.to)),
    kit.svg(`${dir}/icon.png`, 248, 248,
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${t.from}"/><stop offset="1" stop-color="${t.to}"/></linearGradient></defs>
      <circle cx="124" cy="124" r="124" fill="url(#g)"/><g transform="translate(58 58) scale(5.5)" stroke="#fff">${ICONS.dice}</g>`),
  ])
}
