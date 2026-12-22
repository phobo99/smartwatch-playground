// Shared by the watch face and tools/make-assets.mjs, so the preview image
// always matches what the watch draws. Design size: 390x450.

// Character cell sizes in px for each font size used.
export const BIG = { w: 57, h: 125 }
export const SMALL = { w: 16, h: 35 }

const X = 36
const col = (n) => X + n * SMALL.w

export const TIME = { y: 70, hourX: X, colonX: X + BIG.w * 2, minuteX: X + BIG.w * 3 }

export const DATE = {
  y: 198,
  weekX: col(0),
  dayX: col(3),
  slashX: col(5),
  monthX: col(6),
}

export const LUNAR = {
  y: 198,
  labelX: col(10),
  dayX: col(13),
  slashX: col(15),
  monthX: col(16),
  leapX: col(18),
}

export const PROMPT_DATE = { x: X, y: 40 }
export const PROMPT_STATUS = { x: X, y: 236 }

// Shown only while the condition is true, next to the first prompt.
export const STATUS_ICONS = [
  { type: 'CLOCK', text: 'alm', x: col(9), y: 40 },
  { type: 'DISTURB', text: 'dnd', x: col(13), y: 40 },
  { type: 'DISCONNECT', text: '!bt', x: col(17), y: 40, warn: true },
]

// Long-press the face to pick a theme and what each row shows.
// The ids are ours; the watch stores the chosen id, so never renumber them.
export const THEMES = [
  { id: 100001, name: 'green', title: 'Xanh', main: '#33ff66', dim: '#1f9940', aod: '#26a64a' },
  { id: 100002, name: 'amber', title: 'Cam', main: '#ffb000', dim: '#a87400', aod: '#b57d00' },
  { id: 100003, name: 'white', title: 'Trắng', main: '#f2f2f2', dim: '#8a8a8a', aod: '#9a9a9a' },
  { id: 100004, name: 'cyan', title: 'Lam', main: '#4de1ff', dim: '#2b8aa0', aod: '#3095ab' },
]
export const WARN = '#ff5555'

// data: hmUI.data_type name. bar: the system knows a goal or a full level for it.
export const STATS = [
  { id: 200001, data: 'HEART', label: 'hr', unit: 'bpm', title: 'Nhịp tim', sample: '72' },
  { id: 200002, data: 'STEP', label: 'steps', bar: 3, title: 'Bước chân', sample: '6240' },
  { id: 200003, data: 'BATTERY', label: 'batt', unit: '%', bar: 4, title: 'Pin', sample: '81' },
  { id: 200004, data: 'CAL', label: 'kcal', bar: 2, title: 'Calo', sample: '320' },
  { id: 200005, data: 'DISTANCE', label: 'dist', unit: 'km', title: 'Quãng đường', sample: '4.2' },
  { id: 200006, data: 'SLEEP', label: 'sleep', title: 'Giấc ngủ', sample: '7.30' },
  { id: 200007, data: 'SPO2', label: 'spo2', unit: '%', title: 'Oxy máu', sample: '98' },
  { id: 200008, data: 'STRESS', label: 'strs', title: 'Căng thẳng', sample: '31' },
  { id: 200009, data: 'PAI_WEEKLY', label: 'pai', title: 'PAI', sample: '86' },
  { id: 200010, data: 'WEATHER_CURRENT', label: 'temp', unit: '°', title: 'Nhiệt độ', sample: '28' },
  { id: 200011, data: 'STAND', label: 'stand', bar: 3, title: 'Đứng dậy', sample: '7' },
  { id: 200012, data: 'UVI', label: 'uv', title: 'Tia UV', sample: '5' },
]
export const BAR_LEVELS = 6
export const STAT = { labelX: col(0), valueX: col(6), barX: col(15), h: SMALL.h }
export const ROWS = [
  { editId: 101, y: 270, first: 200001 },
  { editId: 102, y: 306, first: 200002 },
  { editId: 103, y: 342, first: 200003 },
]
export const EDIT_ROW = { x: 28, w: 334, h: 35 }
export const EDIT_THEME = { editId: 100, x: 28, y: 74, w: 334, h: 118 }
export const TIP = { w: 170, h: 36 }

// Tap areas that open the other apps of this folder.
export const LUNAR_APP = { appId: 27102, url: 'page/today', x: col(10), y: 184, w: 9 * SMALL.w, h: 60 }
export const SHORTCUT_CELL = { w: 13, h: 29 }
export const SHORTCUTS = [
  { appId: 27101, url: 'page/index', text: '[focus]', x: 82 },
  { appId: 27112, url: 'page/index', text: '[claude]', x: 203 },
].map((s) => ({ ...s, y: 384, w: s.text.length * SHORTCUT_CELL.w, h: 60, textY: 394 }))
