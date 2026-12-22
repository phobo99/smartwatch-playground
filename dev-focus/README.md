# Dev Focus

Pomodoro for Amazfit Bip 6: timer, task labels, stats, a time's-up alert even when the app is closed, a 2-minute exercise every break, and a 20-20-20 eye reminder.

## Screens and gestures

Swipe up/down to change screens, swipe right to go back.

1. **Timer**: progress ring, current phase, end time, position in the cycle (for example 2/4), today's sessions against the goal.
   - Running: `Dừng` (Pause), `+5 phút` (+5 min), `Bỏ qua` (Skip). Paused: `Tiếp` (Resume), `Huỷ` (Cancel), `Bỏ qua`.
   - Tap `# Code` to change the label: Code, Review, `Họp` (Meeting), `Học` (Study), `Khác` (Other).
   - During a break this button becomes that break's exercise (for example `Tập cổ`, Neck exercise), and after you finish it becomes `Đã tập` (Done).
2. **Today**: sessions, focus minutes, goal progress, split by label, exercises today and this week (from Monday).
3. **7 days**: chart (orange = goal met), 30-day total, current and longest streak. Tap a bar to see that day's details, then `Trước` (Previous) / `Sau` (Next).
4. **Settings**.

**Exercise** (opened from the button during a break): a countdown ring for each 20-40 second step with a short instruction, and the watch vibrates lightly on each new step. `Tiếp` goes to the next step, `Bỏ qua` exits without counting. Going through all steps counts as 1 exercise (each break counts once). The screen stays on for the whole exercise.

There are 6 exercises, each about 2 minutes, rotating through areas: neck, shoulders, wrists, upper back, eyes, standing and walking. These are ordinary stretches; do them gently and stop if it hurts; they do not replace a doctor's advice.

Widget (swipe from the watch face): timer with all buttons, today's sessions, tap the area above the buttons to open the app. During a break the widget shows the exercise, and tapping it opens the exercise directly.

## Settings

- **Duration**: 25/5/15, 50/10/20, 90/20/30 (work / break / long break). Swipe up to set each number yourself, plus the number of sessions before a long break.
- **Goal**: 1 to 20 sessions per day.
- **Auto-run**: auto-start breaks (on by default), auto-continue work (off by default).
- **Vibration**: 6 patterns, with a test button.
- **Exercise**: on/off (on by default) and choice of areas, at least 1 area. The end-of-work notification also names the upcoming exercise.
- **20-20-20**: off by default. When on, while you are working, every 20 minutes of work (not counting paused time) you get a light vibrating notification `Nhìn xa 6 m trong 20 giây` (Look 6 m away for 20 seconds), even when the app is closed. It does not remind in the last minute of a session because the time's-up notification is already coming. Has a test button.

Changing the duration does not affect the phase in progress; it only applies from the next phase.

## Rules

- A session counts for the day it ends. Skipped or cancelled sessions do not count. `+5 phút` is added to focus minutes.
- Streak: days with at least 1 session. If today has no session yet, the streak is not lost yet.
- Details are kept for 60 days.
- When the app is closed, the auto-run chain schedules up to **12 alarms** (12 phases, about 6 hours with 50/10) and then stops and waits for you. Opening the app, opening the widget or tapping a timer button recalculates from the start.
- The 20-20-20 reminder uses exactly 1 extra alarm: each reminder schedules the next one. If the watch runs out of slots, the auto-run chain drops its last phase to make room; time's-up alarms always take priority.
- Exercise history is kept for 14 days.
- Data from versions 1, 2 and 3.0 is kept; old sessions get the `Khác` label. A break running from version 3.0 has no exercise.

## Commands

```sh
npm test
npm run preview                    # scan the QR code to install
npm run assets                     # redraw images (macOS)
node ../design/mockups.mjs dev-focus <dir>   # add contact-sheet.png of every screen
```
