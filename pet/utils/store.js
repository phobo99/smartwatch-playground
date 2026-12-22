// The saved pet, shared by the page and the swipe widget.
import { LocalStorage } from '@zos/storage'
import { feed, noticeLevel, parseState, play, prune, withSensors } from './pet.js'
import { readSensors } from './sensors.js'

const KEY = 'pet.v1'

// A LocalStorage instance keeps what it read in memory, so each read uses a new one.
const read = (now) => parseState(new LocalStorage().getItem(KEY, ''), now)
const write = (s) => new LocalStorage().setItem(KEY, JSON.stringify(s))

// Reads the saved pet, adds what the sensors say now and saves when something changed.
export function open(now = Date.now()) {
  const saved = read(now)
  const s = noticeLevel(prune(withSensors(saved, now, readSensors()), now), now)
  if (JSON.stringify(s) !== JSON.stringify(saved)) write(s)
  return s
}

function act(action) {
  const now = Date.now()
  const s = noticeLevel(action(open(now), now), now)
  write(s)
  return s
}
export const feedPet = () => act(feed)
export const playPet = () => act(play)
