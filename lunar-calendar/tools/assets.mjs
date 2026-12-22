// Images added in 3.1, drawn next to the shared ones of design/make-assets.mjs.
export const theme = { from: '#ffe08a', to: '#ff9d3c', glow: '#c98a2b' } // as design/theme.mjs

const line = (body) => `<g fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</g>`
const ICONS = {
  check: line('<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8 12.2l2.8 2.8L16.2 9.5"/>'),
  phone: line('<path d="M5 3.5h3.5l1.7 4.3-2.2 1.4a11 11 0 0 0 6.8 6.8l1.4-2.2 4.3 1.7V19a1.5 1.5 0 0 1-1.6 1.5A16 16 0 0 1 3.5 5.1 1.5 1.5 0 0 1 5 3.5z"/>'),
}

export default async (dir, t, kit) => {
  const icon = (name, size, color) =>
    kit.svg(`${dir}/ic_${name}.png`, size, size, `<g transform="scale(${size / 24})" stroke="${color}">${ICONS[name]}</g>`)
  await Promise.all([
    icon('check', 32, t.to), icon('phone', 32, t.to),
    kit.svg(`${dir}/check_off.png`, 32, 32, '<rect x="2" y="2" width="28" height="28" rx="9" fill="none" stroke="#5a5a62" stroke-width="2.5"/>'),
    kit.svg(`${dir}/check_on.png`, 32, 32,
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${t.from}"/><stop offset="1" stop-color="${t.to}"/></linearGradient></defs>
      <rect x="1" y="1" width="30" height="30" rx="9" fill="url(#g)"/>
      <path d="M9 16.5l4.5 4.5L23 11.5" fill="none" stroke="#1f1403" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`),
    kit.tap(dir, 'tap_card', 340, 150, 26),
    kit.tap(dir, 'tap_call', 196, 76, 20),
  ])
}
