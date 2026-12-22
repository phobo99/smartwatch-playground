import { countdowns, dayInfo } from './calendar.js'
import { upcoming } from './events.js'
import { todoSummary } from './todo.js'

/** What the home page and the widget show for a day. extra: { prep, ticks, people } from the store. */
export const homeData = (today, mine, { prep, ticks, people }) => ({
  info: dayInfo(today),
  counts: countdowns(today),
  events: upcoming(today, mine).slice(0, 3),
  todo: todoSummary(today, mine, prep, ticks, people),
})
