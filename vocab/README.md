# Vocabulary

Learn English words with spaced repetition (Leitner boxes) on the Amazfit Bip 6. Runs offline, on the watch only.

328 hand-written cards, split into 4 decks: **`Công việc IT`** (IT work), **`Họp & email`** (Meetings & email), **`Giao tiếp hằng ngày`** (Everyday conversation), **`Phrasal verbs`** (82 cards per deck).
Each card has the word, its part of speech, a pronunciation hint (capital letters mark the stressed sound; only on words that are easy to mispronounce), the Vietnamese meaning, and one example sentence.

## Screens and gestures

Swipe up/down to change screens, swipe right to go back.

1. **`Học`** (Study): the front shows the word. Tap the card or `Xem nghĩa` (Show meaning) to flip it, then choose `Chưa nhớ` (Not yet) or `Nhớ · N ngày` (Got it · N days; N is the number of days until the next review).
   Due cards are reviewed first, then new cards. Once today's portion is done, `Ôn thêm` (Extra review) appears: the cards studied longest ago that you haven't seen again.
2. **`Thống kê`** (Stats): studied, learned (box 4 or higher, i.e. right 4 times in a row), streak, today's answers and remaining cards, 7-day accuracy, 7-day chart (red is the wrong answers).
3. **`Bộ từ`** (Decks): tap a row to turn that deck on/off.
4. **`Cài đặt`** (Settings): new cards per day, and opens the daily reminder page.

Widget (swipe from the watch face): `Từ của lúc này` (Word of the moment), i.e. the next card in the queue. `Xem nghĩa`, `Nhớ`, `Chưa nhớ` are graded right on the widget; tap anywhere else to open the app.

## Settings

- **New cards per day**: 0 (review only) to 30, in steps of 5, default 10.
- **Daily reminder**: on/off, hour, minute (15-minute steps). The first time you turn it on, it asks for alarm and notification permission; if you refuse, the app shows `chưa có quyền` (no permission yet); turn it off and on again to be asked again. At that time, the watch alerts you with the number of cards to review and new cards, even when the app is closed; if you have already finished studying that day, there is no alert.

## Rules

- Got it: the card moves up one box and is reviewed again after 1, 3, 7, 14, 30, 60 days. Not yet: back to box 0, studied again today (slotted in after another card).
- Extra review: Got it doesn't change the schedule; Not yet moves the card into today's review queue.
- Turning a deck off pauses its cards; progress is kept.
- Streak: a day with at least one answer. If you haven't studied today yet, the streak isn't lost. Details are kept for 30 days.
- New cards are taken in turn from each enabled deck.

## Data and size

- Cards live in `assets/.../decks/<deck>.txt` (24 KB total); only the file for the deck of the card currently shown is read, and cards are not in the code.
  The main page code is about 25 KB, the widget 18 KB, the service 8 KB; the whole install package is about 237 KB (compressed), mostly fonts and button images.
- Progress is stored in `state.v1` (a few KB). To add cards: only append lines at the end of the file and update `count` in `utils/decks.js` (the tests check this).

## Commands

```sh
npm test
node ../design/make-assets.mjs vocab                  # redraw images (macOS)
node --no-warnings ../design/mockups.mjs vocab <dir>  # widget preview and images of every screen
```
