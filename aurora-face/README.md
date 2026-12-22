# Aurora (Amazfit Bip 6 watch face)

Black background, a colored glow, large time (white hours, minutes filled with a color gradient), weekday and date, the lunar date (âm lịch) with a moon in the correct phase, a step ring and two data tiles.

- **Change colors and data:** long-press the watch face > edit. Tap the time frame to pick a color (`Cực quang` (Aurora), `Tím` (Purple), `Hoàng hôn` (Sunset), `Băng` (Ice)). Tap each tile on the right to choose: heart rate, steps, battery, calories, temperature, sleep, blood oxygen, stress, distance, weekly PAI, stand.
- **Tap the moon / lunar date:** opens Lịch Âm (lunar calendar) on today's page (app 27102, must be installed first).
- **Tap the step ring:** opens Dev Focus (app 27101, must be installed first).
- **Tap a data tile:** opens the matching system app.
- **Top corner:** icons for Bluetooth lost (red), do not disturb, alarm; shown only when active.
- **Always On:** only time and date, in dark colors, about 7% of the screen lit.

Limits: the step ring follows the watch's step goal, in 21 steps. The lunar date uses Vietnam time and updates when the day changes and when the screen turns back on.

To change colors or layout: edit `utils/layout.js`, then run (macOS) `npm run assets`, `npm test`, `npm run mockups -- <dir>` to see images of every screen.
