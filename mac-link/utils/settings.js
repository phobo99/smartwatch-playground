// Watch settings, kept in localStorage as one JSON object.
export const SETTINGS_KEY = 'v1.settings'

// The first value offered is not always the default, so defaults are listed.
export const OPTIONS = [
  { key: 'poll', label: 'Hỏi Mac mỗi', values: [10, 15, 30, 60], text: (v) => `${v} giây`, initial: 15 },
  {
    key: 'vibrate', label: 'Rung khi việc chạy xong', values: ['all', 'fail', 'off'],
    text: (v) => ({ all: 'mọi việc', fail: 'chỉ khi lỗi', off: 'tắt' })[v], initial: 'all',
  },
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
