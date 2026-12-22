# Chi tiêu (Spending)

Quick expense logging on Amazfit Bip 6, a monthly budget and monthly bill reminders. Runs entirely on the watch, no phone needed. Amounts are in VND.

## Logging an expense (3 taps)

1. Tap a category: `Ăn uống` (Food), `Cà phê` (Coffee), `Đi lại` (Transport), `Mua sắm` (Shopping), `Hoá đơn` (Bills), `Giải trí` (Entertainment), `Khác` (Other).
2. Tap the amount: buttons like `20k` `50k` `100k`... **add up** (50k + 20k = 70k). `-5k` / `+5k` fine-tune, and the step grows by itself (5k, 10k, 100k, 500k). `Xoá` (Clear) resets to 0.
3. `Lưu` (Save). Swipe right to cancel.

The `Hoàn tác` (Undo) tile on the first screen deletes the expense you just logged (same day).

## Screens

Swipe up/down to change screens, swipe right to go back.

1. **Quick log**: today's total, month's total, what you can still spend today (if a budget is set), the 7 categories.
2. **Today**: the 4 latest expenses. `Chi tiết` (Details) opens the full day's list: tap an expense twice to delete it, `Trước` (Previous) / `Sau` (Next) to see other days.
3. **This week** (from Monday) by category, average per day.
4. **This month** by category.
5. **Budget**: amount left, how much you can still spend per day, how much is left for today. `Đổi ngân sách` (Change budget); save 0 to turn it off.
6. **6 months**: a bar with each month's total. Tap a bar to see that month by category, then `Trước` / `Sau`.
7. **Bills**: bills coming due. Tap one to edit it.

Widget (swipe from the watch face): today's and the month's totals, the nearest bill. Tapping a category logs right away; tapping elsewhere opens the app.

## Bills

- Up to 8, chosen from: `Điện` (Electricity), `Nước` (Water), `Internet`, `Điện thoại` (Phone), `Thẻ tín dụng` (Credit card), `Tiền nhà` (Rent), `Bảo hiểm` (Insurance), `Học phí` (Tuition).
- Each bill has a due day (1–31; 31 means the last day of short months) and an amount (optional).
- Reminders at 9:00, 3 days before and on the due day, even when the app is closed. Each reminder schedules the next one, with at most 16 alarms at a time.
- `Đã trả` (Paid) (in the app, or the button on the notification when there is only one bill) marks this month; if an amount is set, it also logs a `Hoá đơn` expense. `Bỏ đánh dấu đã trả` (Unmark paid) deletes that expense.
- Only the current month counts: an unpaid bill from last month no longer shows once the new month starts.
- The first time you add a bill, the watch asks for alarm and notification permission. If you refuse, the Bills screen shows red text and a `Cho phép` (Allow) button.

## Limits

- Data is kept for 13 months (this month and the 12 before it); older data is deleted automatically.
- One expense is at most 100.000.000đ. Undo is only one step.
- No sync with the phone.

## Commands

```sh
npm test
npm run preview                                    # scan the QR code to install
node ../design/make-assets.mjs money               # redraw images (macOS)
node --no-warnings ../design/mockups.mjs money <dir>   # images of every screen
```
