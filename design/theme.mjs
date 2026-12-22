// The look of each app: gradient, glow, and which images it needs.
export const THEMES = {
  'dev-focus': { from: '#ff3d77', to: '#ffb03a', glow: '#ff5a4d' },
  'lunar-calendar': { from: '#ffe08a', to: '#ff9d3c', glow: '#c98a2b' },
  'pr-radar': { from: '#4fa8ff', to: '#a56bff', glow: '#5a6cff' },
  'claude-monitor': { from: '#f7b48b', to: '#d9623f', glow: '#d9734f' },
}

const line = (body) => `<g fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</g>`
// 24x24 line icons. The stroke colour is added when they are drawn.
export const ICONS = {
  timer: line('<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5M9.5 2.5h5"/>'),
  target: line('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
  repeat: line('<path d="M17 2.5l3.5 3.5L17 9.5M3.5 11V9.5A3.5 3.5 0 0 1 7 6h13.5M7 21.5L3.5 18 7 14.5M20.5 13v1.5A3.5 3.5 0 0 1 17 18H3.5"/>'),
  vibrate: line('<rect x="8" y="4" width="8" height="16" rx="2"/><path d="M4.5 8v8M19.5 8v8M1.5 10v4M22.5 10v4"/>'),
  calendar: line('<rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M3 10h18M8 2.5v4M16 2.5v4M8 14.5h.01M12 14.5h.01M16 14.5h.01"/>'),
  swap: line('<path d="M4 8h15M15.5 4.5L19 8l-3.5 3.5M20 16H5M8.5 12.5L5 16l3.5 3.5"/>'),
  heart: line('<path d="M12 20.5S3.5 15.6 3.5 9.3A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.5 2.5c0 6.3-8.5 11.2-8.5 11.2z"/>'),
  bell: line('<path d="M18 9a6 6 0 0 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 15 18 9M10 20.5a2.3 2.3 0 0 0 4 0"/>'),
  pr: line('<circle cx="6" cy="5.5" r="2.5"/><circle cx="6" cy="18.5" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M6 8v8M18 16V9.5A3.5 3.5 0 0 0 14.5 6H11.5M14 3l-3 3 3 3"/>'),
  spark: line('<path d="M12 2.5v19M2.5 12h19M5.3 5.3l13.4 13.4M18.7 5.3L5.3 18.7"/>'),
}
