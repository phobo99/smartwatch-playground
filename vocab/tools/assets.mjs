// Images of this app, drawn by ../design/make-assets.mjs.
export const theme = { from: '#2dd4bf', to: '#38bdf8', glow: '#22b8c8' }

// Launcher: two stacked word cards with an "A" on the front one.
const CARDS = `<g fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M7 5.5l9.5-2.2a2 2 0 0 1 2.4 1.5l2.6 11.3"/>
  <rect x="3" y="7" width="13" height="15" rx="2.5"/>
  <path d="M6.6 18.5l2.9-8 2.9 8M7.6 16h3.8"/></g>`

export default async function assets(dir, t, kit) {
  await Promise.all([
    kit.tap(dir, 'tap_full', 390, 450, 86),
    kit.tap(dir, 'tap_card', 318, 214, 26),
    kit.tap(dir, 'tap_row', 318, 70, 20),
    kit.icon(`${dir}/ic_bell.png`, 'bell', 40, t.to),
    kit.svg(`${dir}/icon.png`, 248, 248,
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${t.from}"/><stop offset="1" stop-color="${t.to}"/></linearGradient></defs>
      <circle cx="124" cy="124" r="124" fill="url(#g)"/><g transform="translate(58 58) scale(5.5)">${CARDS}</g>`),
  ])
}
