# Pet

Bông is a round little cat-bird living in the Amazfit Bip 6. Bông's mood and energy follow your real day: steps against your goal, last night's sleep, the number of hours you stood up, resting heart rate, and the times you press `Cho ăn` (Feed; when you eat a meal) or `Chơi` (Play; when you take a short break). Bông always says why (`Hôm nay mới đi 1.200 bước`, "Only 1,200 steps so far today") and only nudges gently, never scolds.

Runs offline, on the watch only, no phone needed.

## Screens and controls
In the app, swipe up/down (or turn the crown) to change screens; swipe right to exit.
1. **`Bông`**: animated Bông, the mood (`Vui vẻ` (Happy), `Thong thả` (Relaxed), `Buồn ngủ` (Sleepy), `Hơi buồn` (A bit sad), `Phấn khích` (Excited), `Đang ngủ` (Asleep)), one line explaining why, and two buttons, **`Cho ăn`** and **`Chơi`**. From 22h to 6h Bông sleeps and there are no buttons.
2. **`Hôm nay`** (Today): steps, sleep, stand hours, meals, play breaks, resting heart rate compared with usual.
3. **`7 ngày`** (7 days): Bông's face and the score for each day, average steps, average sleep.
4. **`Lớn lên`** (Growing up): level, XP, three growth stages (`Bé con` (Baby) level 1, `Nhóc` (Kid) level 3, `Lớn rồi` (Grown up) level 6), days together.

**Horizontal swipe widget**: Bông, the mood and one line. Tap to open the app.

## How it is calculated
- Daily XP (max 110): steps reaching the goal 40, 7 hours of sleep 20, meeting the stand goal 20, each meal 5 (max 3), each play 5 (max 3).
- Meals only count if at least 90 minutes apart (max 4 meals/day), plays if 20 minutes apart (max 6).
- Level n starts at 50·n·(n−1) XP: 100, 300, 600, 1000...
- 60 days are stored; XP from older days is still kept.

## Limits
- Bông only knows the data for days you open the app or look at the widget; days you don't open stay empty in the chart.
- Needs permission to read steps, sleep, standing, heart rate (asked at install). If permissions or data are missing, Bông still runs and shows `chưa có` (not yet available).
- Sleep is updated by the watch about every 30 minutes.
- No notifications and no background running.

## Development
- `npm test`: tests the logic, pages, widget and layout.
- `node ../design/make-assets.mjs pet` then `node --no-warnings ../design/mockups.mjs pet <dir>`: draws Bông (tools/assets.mjs) and images of the screens.
