# Fun

A small app for the Amazfit Bip 6 (appId 27113): countdowns, random picks, and a daily quiz. Runs entirely on the watch, no phone or network needed.

## Screens

Opening the app shows a 4-tile menu. Swipe right to go back.

- **`Đếm ngược`** (Countdown): up to 8 entries, nearest at the top, past entries at the bottom.
  - Built in: Tết (Lunar New Year, computed from the Vietnamese lunar calendar, with the year name such as `Tết Đinh Mùi`), `Giáng sinh` (Christmas), `Năm mới` (New Year). They can be deleted and added back.
  - Add your own date: pick a name (`Chuyến đi` (Trip), `Sinh nhật` (Birthday), `Kỷ niệm` (Anniversary), `Ra mắt sản phẩm` (Product launch), `Thi` (Exam), `Nghỉ phép` (Vacation), `Phỏng vấn` (Interview), `Đám cưới` (Wedding)), set day/month/year with the - + buttons, and turn `Hằng năm` (Yearly) on/off (on by default for `Sinh nhật`, `Kỷ niệm`, `Đám cưới`).
  - Tap a row to see details: days and hours:minutes:seconds ticking every second. Deleting takes 2 taps.
- **`Ăn gì?`** (What to eat?): picks a lunch dish from 16 Vietnamese dishes, never repeating the one just picked. `Danh sách` (List) turns each dish on/off (at least 1 dish is always kept).
- **`Ngẫu nhiên`** (Random): 4 screens, swipe up/down to switch:
  `Ai trả tiền?` (Who pays?; 2-8 people, numbered), `Tung đồng xu` (Coin flip; counts heads/tails for the current session), `Xúc xắc` (Dice; 1-3 dice, with total), `Số ngẫu nhiên` (Random number; from 0 to 9999).
- **`Đố vui`** (Quiz): one multiple-choice question a day (programming, history, Vietnamese geography, English), 75 questions, no repeats until the whole set is used. You can only answer once per day. Answering correctly on consecutive days grows the streak; a wrong answer or a skipped day resets it to 0.
- **Swipe widget** (add it from the watch's widget list): the nearest countdown entry and the status of today's quiz. Tap to open the app.

Random results show a short text-shuffling effect, then vibrate. On the `Ăn gì?` and `Ngẫu nhiên` screens you can **shake your wrist** instead of pressing the button (the `lắc tay` (shake) line only appears when the watch has an accelerometer).

## Limits

- There is no notification when a date arrives; you can only see it in the app or the widget.
- Shake sensitivity is tuned by guesswork (two strong shakes within 0.7 seconds) and needs testing on a real watch.
- Data is stored on the watch (key `fun.v1`); uninstalling the app loses it.

## Development

```
npm test                                         # logic, pages, layout
node ../design/make-assets.mjs fun               # images
node --no-warnings ../design/mockups.mjs fun <dir>   # widget preview and images of every screen
```

Questions live in `utils/questions.js`: only append to the end, never reorder (the position is the stored id).
