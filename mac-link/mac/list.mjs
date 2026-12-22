#!/usr/bin/env node
// Edit the lists the watch shows:
//   node mac/list.mjs add <list> <text...>
//   node mac/list.mjs remove <list> <text... | number>
//   node mac/list.mjs clear <list> [--done]      (--done: only ticked items)
//   node mac/list.mjs show [list]
import { addItem, checkName, clearList, readList, readLists, removeItem } from './lists.mjs'

const USAGE = 'usage: node mac/list.mjs add|remove <list> <text> | clear <list> [--done] | show [list]'

function show(name) {
  readList(name).forEach((item, i) => console.log(`${i + 1}. [${item.done ? 'x' : ' '}] ${item.text}`))
}

export function main(args) {
  const [command, list, ...rest] = args
  const text = rest.filter((w) => w !== '--done').join(' ')
  if (command === 'show') {
    if (list) return show(checkName(list))
    for (const { name, items } of readLists()) console.log(`${name}: ${items.filter((i) => i.done).length}/${items.length}`)
    return
  }
  if (!list) throw new Error(USAGE)
  checkName(list)
  if (command === 'add') console.log(`+ ${addItem(list, text).text}`)
  else if (command === 'remove') console.log(removeItem(list, text) ? `- ${text}` : `not found: ${text}`)
  else if (command === 'clear') console.log(`cleared ${clearList(list, rest.includes('--done'))} items`)
  else throw new Error(USAGE)
}

if (import.meta.main) {
  try {
    main(process.argv.slice(2))
  } catch (err) {
    console.error(err.message)
    process.exit(1)
  }
}
