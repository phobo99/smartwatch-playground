// Everything the app saves, under one versioned key, shared by the pages and the swipe widget.
import { LocalStorage } from '@zos/storage'
import { parse } from './state.js'

const KEY = 'fun.v1'

// A LocalStorage instance keeps what it read in memory, so each read uses a new one.
export const load = () => parse(new LocalStorage().getItem(KEY, ''))

export function save(state) {
  new LocalStorage().setItem(KEY, JSON.stringify(state))
  return state
}

// Applies change(state) to what is saved now and saves the result.
export const update = (change) => save(change(load()))
