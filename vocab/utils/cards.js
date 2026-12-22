// Reads a deck file only when one of its cards is shown, and keeps just its lines.
import { closeSync, O_RDONLY, openAssetsSync, readSync, statAssetsSync } from '@zos/fs'
import { decodeUtf8, deckFile, parseLine, splitKey, splitLines } from './decks.js'

const loaded = {}

// The deck file's text, or '' when it cannot be read.
export function deckText(id) {
  try {
    const path = deckFile(id)
    const stat = statAssetsSync({ path })
    if (!stat || !stat.size) return ''
    const buffer = new ArrayBuffer(stat.size)
    const fd = openAssetsSync({ path, flag: O_RDONLY })
    readSync({ fd, buffer })
    closeSync({ fd })
    return decodeUtf8(new Uint8Array(buffer))
  } catch (e) {
    return ''
  }
}

const readLines = (id) => splitLines(deckText(id))

export function deckLines(id) {
  if (!loaded[id]) loaded[id] = readLines(id)
  return loaded[id]
}

// null when the card is gone (a broken file, or data from a newer version).
export function getCard(key) {
  const at = splitKey(key)
  const line = at && deckLines(at.deck)[at.index]
  return line ? { key, deck: at.deck, ...parseLine(line) } : null
}

export const loadedDecks = () => Object.keys(loaded)
