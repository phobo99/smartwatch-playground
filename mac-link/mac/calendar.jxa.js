// Read-only: today's timed events from macOS Calendar through EventKit.
//   osascript -l JavaScript mac/calendar.jxa.js [--status]
// Prints one JSON line: { status, events: [{ title, start, end }] }. Only title and times
// are read; attendees, notes, places and links never leave EventKit.
// The first run asks macOS for permission (a system prompt); --status never asks.
ObjC.import('Foundation')
ObjC.import('EventKit')

const EVENT = 0 // EKEntityTypeEvent
// EKAuthorizationStatus: 0 not asked, 1 restricted, 2 denied, 3 full access, 4 write only.
const NAMES = ['undecided', 'restricted', 'denied', 'ok', 'write_only']
const MAX = 12

function run(argv) {
  const status = () => NAMES[Number($.EKEventStore.authorizationStatusForEntityType(EVENT))] || 'denied'
  if (argv.indexOf('--status') >= 0) return JSON.stringify({ status: status() })

  const store = $.EKEventStore.alloc.init
  if (status() === 'undecided') {
    let answered = false
    const done = () => { answered = true }
    if (store.respondsToSelector('requestFullAccessToEventsWithCompletion:')) store.requestFullAccessToEventsWithCompletion(done)
    else store.requestAccessToEntityTypeCompletion(EVENT, done)
    const until = Date.now() + 60000
    while (!answered && Date.now() < until) {
      $.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(0.2))
    }
  }
  if (status() !== 'ok') return JSON.stringify({ status: status() })

  const now = new Date()
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  const date = (d) => $.NSDate.dateWithTimeIntervalSince1970(d.getTime() / 1000)
  const found = store.eventsMatchingPredicate(store.predicateForEventsWithStartDateEndDateCalendars(date(now), date(midnight), null))
  const events = []
  for (let i = 0; i < Number(found.count); i++) {
    const e = found.objectAtIndex(i)
    if (e.allDay) continue
    events.push({
      title: ObjC.unwrap(e.title) || '',
      start: Math.round(e.startDate.timeIntervalSince1970 * 1000),
      end: Math.round(e.endDate.timeIntervalSince1970 * 1000),
    })
  }
  events.sort((a, b) => a.start - b.start)
  return JSON.stringify({ status: 'ok', events: events.slice(0, MAX) })
}
