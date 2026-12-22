# Lịch Âm (Lunar Calendar) for Amazfit Bip 6

Vietnamese lunar calendar (UTC+7), calculated right on the watch, with no network or phone needed. Requires Zepp OS API 3.0 or later.

## Screens and controls

Swipe vertically to change screens on the main page. Swipe right to go back.

| Screen | Content |
|---|---|
| `Hôm nay` (Today) | Solar date, lunar date, can chi (stem-branch) of the year/month/day, tiết khí (solar term), giờ hoàng đạo (auspicious hours; the current hour is yellow) |
| `Việc hôm nay` (Today's tasks) | The `Chuẩn bị` (Prepare) card (tasks for today or tomorrow, how many are done) and the `Gọi về nhà` (Call home) card (who is overdue). Tap a card to open it |
| `Sắp tới` (Upcoming) | Countdown to mùng 1 (1st day of the lunar month), rằm (full moon, 15th day), Tết (Lunar New Year) and the 3 nearest events. Tap to see the day, `Cả năm` (Whole year) to see them all |
| `Tiện ích` (Tools) | `Lịch tháng`, `Đổi ngày`, `Sự kiện của tôi`, `Nhắc nhở` |
| `Lịch tháng` (Month calendar) | `<` `>` change month; scroll down to change year or go back to today. Tap a day to see its details |
| Day detail | Lunar date, can chi, tiết khí, giờ hoàng đạo, holidays, how many days are left, tasks to prepare (tap to tick). `Thêm sự kiện` (Add event) pre-fills that lunar date |
| `Việc hôm nay` (Today's tasks) | List of tasks for today and tomorrow, tap to tick; people to call with a `Vừa gọi` (Just called) button. `Sửa danh sách` (Edit list) at the bottom |
| `Gọi về nhà` (Call home) | For each person: how long since the last call, yellow when due, red when overdue. `Vừa gọi` records today; tap again (`Hoàn tác`, Undo) to remove it. Tap a name to edit |
| `Đổi ngày` (Convert date) | Tap the top button to switch between solar-to-lunar and lunar-to-solar. Years 1900 to 2100, leap months included |
| Swipe widget | Today and 3 lines: remaining tasks, people to call (if any), then the nearest events |

## `Sự kiện của tôi` (My events)

Up to 12 lunar events, repeating every year. Pick the type (giỗ (death anniversary), sinh nhật (birthday)...), person, day, and month.

- Years with a leap month: the event follows the regular month and does not repeat in the leap month.
- Day 30 in a month that has only 29 days: it falls on day 29. Giao thừa (New Year's Eve) follows the same rule.

This is the common practice; if your family has a different custom, set the date according to that custom.

## Tasks to prepare

Mùng 1 and rằm come with: `Mua hoa` (Buy flowers), `Mua hoa quả` (Buy fruit), `Thắp hương` (Burn incense). Each of my events has its own list, defaulting by type (giỗ: adds `Nấu cỗ` (Cook the feast), `Mời họ hàng` (Invite relatives); sinh nhật: `Mua quà` (Buy a gift), `Mua bánh kem` (Buy a cake), `Gọi điện chúc` (Call to congratulate); việc nhà (household): empty).

Edit in `Việc hôm nay` > `Sửa danh sách`, or with the `Việc chuẩn bị` (Prep tasks) button when editing an event. The watch cannot type text, so you can only toggle from 23 built-in tasks, up to 8 tasks per list. Turning all of them off means no list.

Each occurrence of mùng 1, rằm, giỗ... has its own ticks: the next time starts over from scratch. You can only tick today and upcoming days. A reminder includes the tasks not yet ticked at the time of the reminder.

## `Gọi về nhà` (Call home)

Up to 6 people (`Bố mẹ` (Parents), `Bố` (Dad), `Mẹ` (Mom), `Ông bà` (Grandparents), `Anh` (Older brother), `Chị` (Older sister), `Em` (Younger sibling), `Vợ` (Wife), `Chồng` (Husband), `Con` (Child), `Bạn` (Friend)...), each called once every 3, 7, 14 or 30 days. When adding someone you can choose the last call (from today to 30 days ago). The app only keeps track; it does not make calls.

## `Nhắc nhở` (Reminders)

Off by default. Each item (mùng 1, rằm, holidays, mine) can be set to: `tắt` (off), `tối hôm trước` (the evening before), `sáng hôm đó` (that morning), or both. Evening time 18 to 22, morning time 5 to 9.

`Gọi nhà` (Call home): off, in the evening, or in the morning. It reminds once on the due day (if overdue, it reminds at the next slot), sharing the slot with the other reminders.

The app schedules at most **the 20 nearest reminders** and reschedules them every day you open the app. With every item turned on, 20 reminders last about 2 months; the last reminder will remind you to open the app. If you change the time zone or the watch time, go to `Nhắc nhở` and tap an item to reschedule.

Data from version 3.0 is kept; version 3.1 adds `prep`, `ticks`, `calls` and reschedules reminders the first time the app is opened.

## Sources and limits

- Algorithm by Hồ Ngọc Đức. Tests are checked against the Hong Kong Observatory and xemlicham.com (see `test/reference.mjs`).
- The can chi day changes at 0:00, not at 23:00.
- 24/11 is a day off from 2026, 27/7 from 2027. The app does not account for compensatory days off or swapped days.
- Giờ hoàng đạo is folk content, for reference only.

## Development

```
npm test                       # tests
npm run assets                 # redraw icons, preview (macOS)
node ../design/mockups.mjs lunar-calendar DIR # add images of every screen to DIR
npm run preview                # install on the watch
```
