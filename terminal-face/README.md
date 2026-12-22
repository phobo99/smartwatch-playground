# Terminal (Amazfit Bip 6 watch face)

- **Change color and data fields:** long-press the watch face > edit. Tap the time frame to change color (green, orange, white, blue). Tap each line to choose one of 12 data fields.
- **Tap a data line:** opens the matching system app.
- **Tap the lunar date:** opens Lịch Âm. `[focus]` `[claude]` open Dev Focus and Claude Monitor (must be installed first).
- **Top corner:** `alm` alarm set, `dnd` do not disturb, `!bt` Bluetooth lost.
- **Always On:** only time and date, under 10% of the screen.

To change colors or layout: edit `utils/layout.js`, run `npm run assets` (macOS), `npm test`, then `zeus preview`.
