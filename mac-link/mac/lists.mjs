// Lists for the watch: ~/.mac-link/lists/<name>.json. Hand-written files may be
//   ["Sữa", "Trứng"]   or   [{ "text": "Sữa", "done": true }]   or   { "items": [...] }
// and are saved back as { "items": [{ "text", "done" }] }.
import path from 'node:path'
import { cleanText, LIST_NAME } from '../utils/shared.js'
import { fileIn, namesIn, readJson, writeJson } from './store.mjs'

export const MAX_LISTS = 4
export const MAX_ITEMS = 40
const listsDir = () => fileIn('lists')
const listFile = (name) => path.join(listsDir(), `${name}.json`)

export function checkName(name) {
  if (!LIST_NAME.test(String(name))) throw new Error(`Bad list name "${name}": letters, digits, - and _ only, up to 24`)
  return String(name)
}

export function normalize(data) {
  const raw = Array.isArray(data) ? data : data && Array.isArray(data.items) ? data.items : []
  return raw
    .map((item) => (typeof item === 'string' ? { text: item } : item || {}))
    .map((item) => ({ text: cleanText(item.text), done: item.done === true }))
    .filter((item) => item.text)
}

export const readList = (name) => normalize(readJson(listFile(checkName(name))))
const save = (name, items) => writeJson(listFile(name), { items })

export function readLists() {
  return namesIn(listsDir())
    .filter((f) => f.endsWith('.json') && LIST_NAME.test(f.slice(0, -5)))
    .map((f) => f.slice(0, -5))
    .sort()
    .slice(0, MAX_LISTS)
    .map((name) => ({ name, items: readList(name).slice(0, MAX_ITEMS) }))
}

export function addItem(name, text) {
  const item = { text: cleanText(text), done: false }
  if (!item.text) throw new Error('Nothing to add')
  const items = readList(name)
  if (items.length >= MAX_ITEMS) throw new Error(`"${name}" is full (${MAX_ITEMS} items)`)
  save(checkName(name), [...items, item])
  return item
}

// By text, or by its number in `show` (1 = first).
export function removeItem(name, what) {
  const items = readList(name)
  const n = /^\d+$/.test(what) ? Number(what) - 1 : items.findIndex((i) => i.text === cleanText(what))
  if (!items[n]) return false
  save(name, items.filter((_, i) => i !== n))
  return true
}

export function clearList(name, doneOnly = false) {
  const items = readList(name)
  const kept = doneOnly ? items.filter((i) => !i.done) : []
  save(checkName(name), kept)
  return items.length - kept.length
}

// From the watch. Matches by text: the first item with that text not already in that state.
export function tickItem(name, text, done) {
  if (!LIST_NAME.test(String(name)) || typeof done !== 'boolean') return false
  const items = readList(name)
  const n = items.findIndex((i) => i.text === cleanText(text) && i.done !== done)
  if (n < 0) return items.some((i) => i.text === cleanText(text)) // already so: fine
  items[n] = { ...items[n], done }
  save(name, items)
  return true
}
