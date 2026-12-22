// Images of Chi tiêu, drawn by design/make-assets.mjs:  node ../design/make-assets.mjs money
export const theme = { from: '#fbbf24', to: '#fb7185', glow: '#f08a4b' }

const line = (body, width = 2) =>
  `<g fill="none" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${body}</g>`

// 24x24 line icons, one per category in the order of utils/money.js CATEGORIES.
const CATEGORY_ICONS = [
  // Ăn uống: a bowl and chopsticks
  line('<path d="M3 12h18a9 8 0 0 1-18 0z"/><path d="M12.5 2.5l-1.5 9.5M19.5 3.5l-6 8.5M8 21h8"/>'),
  // Cà phê
  line('<path d="M4 9h12v4.5a5.5 5.5 0 0 1-5.5 5.5h-1A5.5 5.5 0 0 1 4 13.5z"/><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8 2.5c-1 1.2 1 2.3 0 3.5M12 2.5c-1 1.2 1 2.3 0 3.5"/>'),
  // Đi lại: a motorbike
  line('<circle cx="5" cy="16.5" r="3.5"/><circle cx="19" cy="16.5" r="3.5"/><path d="M8.5 16.5h5.5l2.5-7h-3M16.5 9.5l2.5 7M5 16.5l3-5h6M12.5 6.5h4"/>'),
  // Mua sắm
  line('<path d="M5 7.5h14l-1.2 13.5H6.2z"/><path d="M9 10.5V6a3 3 0 0 1 6 0v4.5"/>'),
  // Hoá đơn: a receipt
  line('<path d="M6 2.5h12v19l-3-2-3 2-3-2-3 2z"/><path d="M9.5 7.5h5M9.5 11.5h5M9.5 15.5h3"/>'),
  // Giải trí: a game pad
  line('<rect x="2.5" y="7" width="19" height="11" rx="5.5"/><path d="M8 10.5v4M6 12.5h4M15.5 11.5h.01M18 13.5h.01"/>'),
  // Khác
  line('<circle cx="12" cy="12" r="9"/><path d="M7.8 12h.01M12 12h.01M16.2 12h.01" stroke-width="3"/>'),
]
const OTHER = {
  undo: line('<path d="M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  list: line('<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01" stroke-width="2.4"/>'),
  bell: line('<path d="M18 9a6 6 0 0 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 15 18 9M10 20.5a2.3 2.3 0 0 0 4 0"/>'),
  wallet: line('<path d="M19 7.5V5.5a2 2 0 0 0-2-2H5.5a2.5 2.5 0 0 0 0 5H20a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 20.5H5.5A2.5 2.5 0 0 1 3 18V6"/><circle cx="16.5" cy="14.5" r="1.3"/>'),
}

// Gradient strokes in user space, so straight lines (with a flat bounding box) still show.
const gradient = ({ from, to }) =>
  `<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="2" y1="2" x2="22" y2="22"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>`
const gradientIcon = (kit, file, body, size, t) =>
  kit.svg(file, size, size, `${gradient(t)}<g transform="scale(${size / 24})" stroke="url(#g)">${body}</g>`)

export default async function (dir, t, kit) {
  await Promise.all([
    ...CATEGORY_ICONS.flatMap((body, i) => [
      gradientIcon(kit, `${dir}/ic_c${i}.png`, body, 36, t),
      gradientIcon(kit, `${dir}/ic_c${i}_s.png`, body, 26, t),
    ]),
    ...['undo', 'list', 'bell'].map((name) => gradientIcon(kit, `${dir}/ic_${name}.png`, OTHER[name], 32, t)),
    kit.ring(`${dir}/ring.png`, 186, 16, t.from, t.to),
    kit.ring(`${dir}/ring_red.png`, 186, 16, '#ff8a7a', '#ff3b4e'),
    kit.tap(dir, 'tap_tile', 100, 86, 22),
    kit.tap(dir, 'tap_wide', 209, 86, 22),
    kit.tap(dir, 'tap_row', 318, 64, 20),
    kit.tap(dir, 'tap_item', 318, 62, 18),
    kit.tap(dir, 'tap_col', 52, 250, 14),
    kit.tap(dir, 'tap_full', 390, 450, 86),
    kit.svg(`${dir}/icon.png`, 248, 248, `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${t.from}"/><stop offset="1" stop-color="${t.to}"/></linearGradient></defs>
      <circle cx="124" cy="124" r="124" fill="url(#g)"/><g transform="translate(58 58) scale(5.5)" stroke="#fff">${OTHER.wallet}</g>`),
  ])
}
