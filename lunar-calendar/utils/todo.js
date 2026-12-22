// Which checklists belong to a day, and what "Việc hôm nay" shows.
import { lunarMonthName, toLunar } from './calendar.js'
import { dueCalls } from './calls.js'
import { mineName, mineOn } from './events.js'
import { eventItems, listKey, mineId, unticked } from './prep.js'

/** Checklists of one day: [{ key, name, items }]; lists without items are left out. */
export function checklistsOn(jd, lunar, mine, prep) {
  const month = lunarMonthName(lunar)
  const lists = []
  if (lunar.day === 1) lists.push({ key: listKey(jd, 'f'), name: `Mùng 1 tháng ${month}`, items: prep.first })
  if (lunar.day === 15) lists.push({ key: listKey(jd, 'r'), name: `Rằm tháng ${month}`, items: prep.full })
  for (const e of mineOn(lunar, mine)) {
    const key = listKey(jd, mineId(e))
    // Two identical events on one day share one list.
    if (!lists.some((l) => l.key === key)) lists.push({ key, name: mineName(e), items: eventItems(e) })
  }
  return lists.filter((l) => l.items.length)
}

/** Today's and tomorrow's lists, with what is left: [{ key, name, items, left, when }]. when: 0 today, 1 tomorrow. */
export function todoLists(today, mine, prep, ticks) {
  return [0, 1].flatMap((when) => checklistsOn(today + when, toLunar(today + when), mine, prep)
    .map((list) => ({ ...list, when, left: unticked(list, ticks) })))
}

/** What home and the widget show: the first list with work left (or the first list), and who to call. */
export function todoSummary(today, mine, prep, ticks, people) {
  const lists = todoLists(today, mine, prep, ticks)
  return {
    list: lists.find((l) => l.left.length) || lists[0] || null,
    calls: dueCalls(people, today),
    people: people.length,
  }
}
