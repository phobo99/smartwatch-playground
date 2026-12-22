// The built-in decks. Cards live in assets/decks/<id>.txt, one per line:
//   word|pos|hint|meaning|example
// A card is known by `<deck>:<line>`, so lines may only be added at the end of a file.
// `count` is kept here so the reminder service can count new cards without reading the files
// (a test checks it against the files).
export const DECKS = [
  { id: 'it', name: 'Công việc IT', count: 82 },
  { id: 'meet', name: 'Họp & email', count: 82 },
  { id: 'daily', name: 'Giao tiếp hằng ngày', count: 82 },
  { id: 'phrasal', name: 'Phrasal verbs', count: 82 },
]

export const deckById = (id) => DECKS.find((d) => d.id === id)
export const deckFile = (id) => `decks/${id}.txt`

export const POS = { n: 'danh từ', v: 'động từ', adj: 'tính từ', adv: 'trạng từ', pv: 'cụm động từ', ph: 'cụm từ' }

export const cardKey = (deck, index) => `${deck}:${index}`
export function splitKey(key) {
  const at = typeof key === 'string' ? key.indexOf(':') : -1
  return at < 0 ? null : { deck: key.slice(0, at), index: +key.slice(at + 1) }
}

export function parseLine(line) {
  const [word = '', pos = '', hint = '', meaning = '', example = ''] = line.split('|')
  return { word, pos, hint, meaning, example }
}

export const splitLines = (text) => text.split('\n').filter((line) => line.length > 0)

// The watch gives the file as bytes and has no TextDecoder.
export function decodeUtf8(bytes) {
  let out = ''
  let i = 0
  while (i < bytes.length) {
    const b = bytes[i]
    let code
    if (b < 0x80) { code = b; i += 1 } else if (b < 0xe0) {
      code = ((b & 0x1f) << 6) | (bytes[i + 1] & 0x3f); i += 2
    } else if (b < 0xf0) {
      code = ((b & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f); i += 3
    } else {
      code = ((b & 0x07) << 18) | ((bytes[i + 1] & 0x3f) << 12) | ((bytes[i + 2] & 0x3f) << 6) | (bytes[i + 3] & 0x3f); i += 4
    }
    out += String.fromCodePoint(code)
  }
  return out
}
