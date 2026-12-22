// Text helpers: measuring, cutting, wrapping, and Vietnamese dates.
const ADVANCE = 0.6 // em per cell, about one average letter

// Widths in em/100 of Be Vietnam Pro SemiBold, which is a little wider than Medium.
const WIDTHS = {}
for (const [w, chars] of [
  [26, " '`"], [29, 'Iijlíìỉĩị·Í'], [34, '!.:,;'], [40, 'f"'], [44, 'r1t|()'], [49, '{}J~[]'], [53, '*z\\/s'], [59, '<>ku^nvxyưýỳỷỹỵ'],
  [62, '7húùủũụứừửữự-?ecêéèẻẽẹếềểễệ'], [66, 'E+FLÊẾ$agoỡ28SZbdpqăâôơáàảãạắằẳẵặấầẩẫậóòỏõọốồổỗộớờởợ'], [70, '35PTđ069BKRY–'],
  [75, '4_HUV=DNXƯÚ'], [79, '&AĂÂÁÀẢÃẠẤCGĐ'], [84, '…#OQÔƠỐ'], [90, '%Mwm'], [104, '→@W'],
]) for (const ch of chars) WIDTHS[ch] = w / 60

const cells = (ch) => WIDTHS[ch] || (ch.codePointAt(0) >= 0x2e80 ? 2 : 1.3) // CJK and emoji are double width
export const width = (text) => [...text].reduce((sum, ch) => sum + cells(ch), 0)

// Keeps a few px spare, so rounding on the watch cannot turn a full line into "…".
export const charsIn = (w, size) => (w - 4) / (size * ADVANCE)
export const textWidth = (text, size) => Math.ceil(width(text) * size * ADVANCE) + 4
export const lineHeight = (size) => Math.round(size * 1.4)

export function cut(text, max) {
  if (width(text) <= max) return text
  let out = ''
  for (const ch of text) {
    if (width(`${out}${ch}…`) > max) break
    out += ch
  }
  return `${out.trimEnd()}…`
}

export function wrap(text, max, maxLines) {
  const lines = []
  let rest = text.trim()
  while (rest && lines.length < maxLines - 1 && width(rest) > max) {
    let end = 0
    let used = 0
    for (const ch of rest) {
      if (used + cells(ch) > max) break
      used += cells(ch)
      end += ch.length
    }
    const space = rest.lastIndexOf(' ', end)
    if (space > 0) end = space
    lines.push(rest.slice(0, end).trimEnd())
    rest = rest.slice(end).trim()
  }
  if (rest) lines.push(cut(rest, max))
  return lines
}

const pad = (n) => String(n).padStart(2, '0')

export function formatTime(ms, now) {
  const d = new Date(ms)
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  return d.toDateString() === new Date(now).toDateString()
    ? time
    : `${time} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`
}

export function ageText(ms, now) {
  const minutes = Math.floor((now - ms) / 60000)
  if (minutes < 1) return 'vừa xong'
  if (minutes < 60) return `${minutes} phút`
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} giờ`
  const days = Math.floor(minutes / 60 / 24)
  return days < 60 ? `${days} ngày` : `${Math.floor(days / 30)} tháng`
}
