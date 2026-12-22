# Habits

Track daily habits on the Amazfit Bip 6, no phone needed. You pick up to 5 habits from a built-in list (the watch cannot type text), and tap once a day to mark each one. The app has streaks, a 5-week heatmap, a reminder for unfinished habits, and a yearly reading goal.

## Built-in list

- **Yes / no**: `Tập thể dục` (Exercise), `Học tiếng Anh` (Study English), `Thiền` (Meditate), `Đi bộ` (Walk), `Không mạng xã hội` (No social media), `Ngủ trước 23h` (Sleep before 11 pm), `Dậy sớm` (Wake up early), `Viết nhật ký` (Journal), `Uống vitamin` (Take vitamins).
- **Counted, with a daily goal**: `Đọc sách` (Read; pages, default 20, +5 per tap), `Uống nước` (Drink water; cups, 8, +1), `Chống đẩy` (Push-ups; reps, 30, +10).

## Screens and gestures

Swipe up/down to change screens, swipe right to go back.

1. **`Hôm nay`** (Today): each habit is a tile. Tap to mark it done (tap again to undo), or add one step for counted habits. Done tiles turn green. While you have fewer than 5 habits there is a `Thêm` (Add) tile.
2. **`7 ngày qua`** (Last 7 days): one row per habit, one cell per day (green = done, dark green = partly done). Tap a row to see its details.
3. **`Cài đặt`** (Settings): `Thói quen` (Habits), `Nhắc nhở` (Reminder), `Sách năm nay` (Books this year).

**Habit details** (2 screens):
- Current streak, longest streak, 5-week heatmap (this week is the bottom row, the white-outlined cell is today), completion rate this month.
- Log for `Hôm nay` (Today) or `Hôm qua` (Yesterday), so you can still fix a day you forgot to mark; for counted habits, adjust the amount done and the daily goal.

**Widget** (swipe from the watch face): today's tiles; tapping a tile marks it right away; tap anywhere else to open the app.

## Settings

- **`Thói quen`** (Habits): tap to add or remove, up to 5. Removing a habit keeps its history; add it back and it shows up again.
- **`Nhắc nhở`** (Reminder): on/off, hour and minute (5-minute steps). At that time, if some habits are still unfinished, the watch alerts you with the list; if everything is done, it stays silent. Works even when the app is closed. The first time you turn it on, the watch asks for alarm and notification permission; if you refuse, the reminder stays off and you will be asked again when you turn it back on. There is a `Thử thông báo` (Test notification) button.
- **`Sách năm nay`** (Books this year): books finished against the yearly goal, pages read (taken from the `Đọc sách` habit), daily average, pages needed per day to stay on track, and the projection for the full year. Tap `Xong 1 cuốn` (Finished 1 book) when you finish a book. Swipe up to change the goal (books per year, pages per book).

## Rules and limits

- A streak counts consecutive done days. If today isn't done yet, the streak isn't lost. A counted habit is done when it reaches that day's own goal; changing the goal only applies from today on.
- Details are kept for 120 days. Older days are deleted, but streaks and records are kept.
- Only today and yesterday can be edited.
- The reminder schedules 14 alarms ahead; each alert schedules one more, and opening the app reschedules from scratch. If the watch accepts fewer alarms, the chain is shorter but still extends itself; if no alarm can be set, Settings shows `lỗi` (error).
- Pages for the year only count from when you started using the app.

## Commands

```sh
npm test
npm run preview                                  # scan the QR code to install
node ../design/make-assets.mjs habits            # redraw images (macOS)
node --no-warnings ../design/mockups.mjs habits <dir>   # images of every screen
```
