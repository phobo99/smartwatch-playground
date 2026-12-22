// Card lookup without @zos/fs, for the swipe widget. The page copies each deck's text into
// storage once (copyDecks); the widget reads cards from there and never opens a file.
import { LocalStorage } from '@zos/storage'
import { DECKS, parseLine, splitKey, splitLines } from './decks.js'

const storeKey = (id) => `deck.v1.${id}`

const COPIED = 'deck.v1.copied' // bump with storeKey when the deck files change

// readText(id) returns the deck file's text. After the first full copy, opening the app
// only reads this one small flag instead of every deck.
export function copyDecks(readText) {
  const storage = new LocalStorage()
  if (storage.getItem(COPIED, '') === 'yes') return
  let all = true
  for (const { id } of DECKS) {
    const text = readText(id)
    if (text) storage.setItem(storeKey(id), text)
    else all = false
  }
  if (all) storage.setItem(COPIED, 'yes')
}

const lines = {}

// Same shape as getCard() in cards.js; null until the page has copied the deck.
export function storedCard(key) {
  const at = splitKey(key)
  if (!at) return null
  if (!lines[at.deck] || !lines[at.deck].length) lines[at.deck] = splitLines(new LocalStorage().getItem(storeKey(at.deck), ''))
  const line = lines[at.deck][at.index]
  return line ? { key, deck: at.deck, ...parseLine(line) } : null
}
