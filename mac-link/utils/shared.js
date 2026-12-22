// Shared by the watch, the phone and the Mac server.

// Quick notes: the watch sends only the number, the Mac writes the phrase.
export const PRESETS = ['Gọi lại', 'Xem lại PR', 'Mua đồ', 'Ý tưởng']

// The only things the watch may ask the Mac to do.
export const CONTROLS = ['lock', 'display_sleep', 'mute', 'unmute', 'play_pause', 'volume_down', 'volume_up']

// "45 giây", "2 phút 5 giây", "1 giờ 3 phút".
export function durationText(ms) {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return `${s} giây`
  const m = Math.floor(s / 60)
  if (m < 60) return s % 60 ? `${m} phút ${s % 60} giây` : `${m} phút`
  const h = Math.floor(m / 60)
  return m % 60 ? `${h} giờ ${m % 60} phút` : `${h} giờ`
}

// Same rule everywhere so the Mac and the watch agree on what a list may be called.
export const LIST_NAME = /^[\p{L}\p{N}_-]{1,24}$/u
export const MAX_TEXT = 60
export const cleanText = (value) =>
  String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT)
