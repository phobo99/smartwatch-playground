// Shared by the watch face and the tools, so previews always match the watch.
// Design size 390x450, screen corner radius 86.

export const SCREEN = { w: 390, h: 450, radius: 86 }

// Font sizes and fixed digit cells (Be Vietnam Pro digits differ in width).
// cell = 0.72 em, the widest digit.
export const BIG = { size: 112, w: 81, h: 96, colon: 36 }
export const SMALL = { size: 26, w: 19, h: 34, slash: 15 }
export const VALUE = { size: 28, w: 21, h: 36, dot: 11 }
export const RING_DIGIT = { size: 22, w: 16, h: 30 }

export const STATUS = [
  { type: 'DISCONNECT', name: 'bt', x: 147 },
  { type: 'DISTURB', name: 'dnd', x: 183 },
  { type: 'CLOCK', name: 'alarm', x: 219 },
].map((s) => ({ ...s, y: 20, size: 24 }))

const DATE_X = 66
export const DATE = {
  y: 56,
  weekX: DATE_X,
  weekW: 124,
  dayX: DATE_X + 134,
  slashX: DATE_X + 134 + SMALL.w * 2,
  monthX: DATE_X + 134 + SMALL.w * 2 + SMALL.slash,
}

export const TIME = {
  y: 104,
  hourX: 15,
  colonX: 15 + BIG.w * 2,
  minuteX: 15 + BIG.w * 2 + BIG.colon,
}

export const LUNAR = {
  moonX: 112, moonY: 224, moonSize: 44,
  labelX: 168, labelW: 36,
  textX: 210, textW: 110, y: 229,
}
// Tap the moon or lunar date: open Lịch Âm on today.
export const LUNAR_TAP = { name: 'lunar', appId: 27102, url: 'page/today', x: 100, y: 216, w: 200, h: 62 }

export const RING = { x: 40, y: 286, size: 124, width: 11, levels: 21 }
export const RING_ICON = { x: RING.x + RING.size / 2 - 13, y: RING.y + 19, size: 26 }
export const RING_VALUE = { x: RING.x + 12, y: RING.y + 47, w: RING.size - 24 }
export const RING_LABEL = { x: RING.x + 22, y: RING.y + 80, w: RING.size - 44, h: 22 }
// Tap the ring: open Dev Focus.
export const RING_TAP = { name: 'ring', appId: 27101, url: 'page/index', x: RING.x, y: RING.y, w: RING.size, h: RING.size }

// Complication cards on the right. editId is stored by the watch: never renumber.
export const CARD = { x: 180, w: 176, h: 60, radius: 22, iconX: 14, iconSize: 26, valueX: 52, valueY: 12 }
export const SLOTS = [
  { editId: 101, y: 290, first: 200001 },
  { editId: 102, y: 358, first: 200003 },
]

// Long-press the face > edit. Tap the time to change the accent.
export const EDIT_ACCENT = { editId: 100, x: 8, y: 98, w: 374, h: 108 }
export const TIP = { w: 170, h: 36 }

// The watch stores these ids, so never renumber them.
export const ACCENTS = [
  { id: 100001, name: 'aurora', title: 'Cực quang', from: '#7cf5b0', to: '#38c8ff', glow: '#25b88a' },
  { id: 100002, name: 'violet', title: 'Tím', from: '#d9a4ff', to: '#7a6bff', glow: '#7a52e0' },
  { id: 100003, name: 'sunset', title: 'Hoàng hôn', from: '#ffc35a', to: '#ff5f7a', glow: '#e0573f' },
  { id: 100004, name: 'ice', title: 'Băng', from: '#f4f7ff', to: '#8fa8ff', glow: '#5c74c8' },
]

// data: hmUI.data_type name. dot: separator image for this value. sample: shown in previews.
export const COMPLICATIONS = [
  { id: 200001, data: 'HEART', icon: 'heart', unit: 'bpm', title: 'Nhịp tim', sample: '72' },
  { id: 200002, data: 'STEP', icon: 'steps', title: 'Bước chân', sample: '8240' },
  { id: 200003, data: 'BATTERY', icon: 'battery', unit: '%', title: 'Pin', sample: '81' },
  { id: 200004, data: 'CAL', icon: 'flame', unit: 'kcal', title: 'Calo', sample: '320' },
  { id: 200005, data: 'WEATHER_CURRENT', icon: 'temp', unit: '°', title: 'Nhiệt độ', sample: '28', negative: true },
  { id: 200006, data: 'SLEEP', icon: 'sleep', dot: 'colon', title: 'Giấc ngủ', sample: '7.30' },
  { id: 200007, data: 'SPO2', icon: 'spo2', unit: '%', title: 'Oxy máu', sample: '98' },
  { id: 200008, data: 'STRESS', icon: 'stress', title: 'Căng thẳng', sample: '31' },
  { id: 200009, data: 'DISTANCE', icon: 'route', unit: 'km', dot: 'dot', title: 'Quãng đường', sample: '5.42' },
  { id: 200010, data: 'PAI_WEEKLY', icon: 'pai', unit: 'PAI', title: 'PAI tuần', sample: '86' },
  { id: 200011, data: 'STAND', icon: 'stand', unit: '/12', title: 'Đứng dậy', sample: '7' },
]

export const WEEKDAYS = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật']

// Lunar date as TEXT_IMG text: the dot image is a slash, "u" is the leap-month mark.
export const lunarText = ({ day, month, leap }) => `${day}.${month}${leap ? 'u' : ''}`
