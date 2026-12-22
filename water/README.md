# Water

Track how much water you drink each day on the Amazfit Bip 6: one tap adds a cup, plus a goal, a 7-day chart, a streak, and drink reminders that work even when the app is closed. Runs entirely on the watch, no phone needed.

## Screens and gestures

Swipe up/down to change screens, swipe right to go back.

1. **`Hôm nay`** (Today): progress ring, ml so far against the goal, number of cups. `+1 cốc · 250 ml` (+1 cup) adds a cup, `Hoàn tác` (Undo) removes the latest cup. Bottom line: how many ml are left and when the next reminder is due, or the streak once the goal is reached.
2. **`Các cốc hôm nay`** (Today's cups): a 0h-24h strip marking each cup, and a list of times and amounts (newest first).
3. **`7 ngày`** (7 days): chart in liters (light blue = goal reached, horizontal line = goal), streak, average, number of days the goal was reached. Tap a bar to see that day, then `Trước` (Previous) / `Sau` (Next).
4. **`Cài đặt`** (Settings): 4 tiles.

Widget (swipe from the watch face): progress ring and a `+1 cốc` button that logs immediately; tap anywhere else to open the app.

## Settings

- **`Mục tiêu`** (Goal): 1000 to 5000 ml, in steps of 250 (default 2000). Changing the goal applies to today; past days keep the goal they had.
- **`Cỡ cốc`** (Cup size): 150, 250, 350, 500 ml (default 250).
- **`Nhắc uống`** (Drink reminders): on/off (default off), every 1 hour, 1.5 hours or 2 hours.
- **`Giờ thức`** (Waking hours): start 5:00-12:00, end 16:00-24:00, in 30-minute steps (default 8:00-22:00).

## Drink reminders

- A reminder fires N minutes after the latest cup (or after the reminder settings were changed), then every N minutes as long as you still haven't drunk. Drinking a cup resets the count.
- Reminders only fire during waking hours. In the morning, the first reminder is at start time + N. Once the goal is reached, there are no more reminders that day.
- Up to 10 alarms are scheduled ahead; each time an alarm fires, the app-service schedules one more, so the chain keeps running while the app is closed.
- The first time you turn reminders on, the watch asks for alarm and notification permission. If you refuse, the screen shows a red warning and a `Cấp quyền` (Grant permission) button.

## Limits

- Details are kept for 60 days; the streak keeps counting beyond 60 days.
- At most 40 cups per day. Past cups cannot be edited or deleted; only today's latest cup can be undone.
- The 24:00 end time means until midnight; the latest reminder is the last one before 24:00.

## Commands

```sh
npm test
npm run preview                    # scan the QR code to install
npm run assets                     # redraw images and the widget preview (macOS)
node --no-warnings ../design/mockups.mjs water <dir>   # contact sheet of every screen
```
