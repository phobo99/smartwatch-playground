// Images added in 3.1, drawn by design/make-assets.mjs next to the shared ones.
export const theme = { from: '#ff3d77', to: '#ffb03a', glow: '#ff5a4d' }

const line = (body) => `<g fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</g>`
// 24x24 line icons.
const ICONS = {
  // A person stretching both arms up.
  move: line('<circle cx="12" cy="4.5" r="2"/><path d="M5 3.5l3.5 5h7L19 3.5M12 8.5v6M12 14.5l-3.5 7M12 14.5l3.5 7"/>'),
  eye: line('<path d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7-4 7-10.5 7S1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3"/>'),
}

export default async (dir, t, kit) => Promise.all([
  kit.tap(dir, 'tap_tile_s', 155, 106, 22),
  kit.ring(`${dir}/ring_move.png`, 200, 14, '#2fd6c3', '#7ef29a'),
  ...Object.entries(ICONS).map(([name, body]) =>
    kit.svg(`${dir}/ic_${name}.png`, 40, 40, `<g transform="scale(${40 / 24})" stroke="${t.to}">${body}</g>`)),
])
