// Watch settings, kept in localStorage as one JSON object.
export const SETTINGS_KEY = 'settings'

const onOff = { values: [true, false], text: (v) => (v ? 'bật' : 'tắt') }
const limit = { values: [0, 50, 70, 80, 90, 95], text: (v) => (v ? `từ ${v}%` : 'tắt') }

// The first value offered is not always the default, so defaults are listed.
export const OPTIONS = [
  { key: 'poll', label: 'Hỏi Mac mỗi', values: [10, 15, 30, 60], text: (v) => `${v} giây`, initial: 15 },
  { key: 'onWaiting', label: 'Rung khi phiên chờ bạn', ...onOff, initial: true },
  { key: 'onDone', label: 'Rung khi phiên xong', ...onOff, initial: false },
  { key: 'five_hour', label: 'Rung theo usage 5 giờ', ...limit, initial: 90 },
  { key: 'seven_day', label: 'Rung theo usage 7 ngày', ...limit, initial: 90 },
  { key: 'sessions', label: 'Màn Phiên', ...onOff, initial: true },
  { key: 'charts', label: 'Màn Biểu đồ', ...onOff, initial: true },
  { key: 'today', label: 'Màn Hôm nay', ...onOff, initial: true },
  { key: 'projects', label: 'Màn Dự án', ...onOff, initial: true },
]

export function parseSettings(text) {
  let saved = {}
  try {
    saved = JSON.parse(text) || {}
  } catch (e) {} // nothing saved yet
  const settings = {}
  OPTIONS.forEach(({ key, values, initial }) => {
    settings[key] = values.indexOf(saved[key]) >= 0 ? saved[key] : initial
  })
  return settings
}

export function nextValue(settings, key) {
  const { values } = OPTIONS.find((o) => o.key === key)
  return { ...settings, [key]: values[(values.indexOf(settings[key]) + 1) % values.length] }
}
