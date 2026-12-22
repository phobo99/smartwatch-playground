# Shared UI for the apps

- `theme.mjs`: color gradients and icon set for the first apps.
- `make-assets.mjs [app]`: draws the glow, rings, moon and icons; copies the Be Vietnam Pro font (OFL).
  Newer apps bring their own colors and images in `<app>/tools/assets.mjs`.
- `mockups.mjs <app> [dir]`: runs the app's real drawing code (`<app>/tools/samples.mjs`), creates the widget preview image and images of every screen, and reports any text that overflows its box.

Text and background colors are in `COLOR` in each app's `utils/view.js`. macOS only.

## Conventions
- Black background, white text `0xffffff`, secondary text `0x9a9aa2`, cards `0x17171b` with radius 20-26, tracks `0x2a2a30`, red `0xff5a5f`.
- Every screen has `glow.png` at the top. Titles 24-25 bold, body text 17 or larger.
- Fonts `fonts/Medium.ttf` and `fonts/Bold.ttf`; Chinese, Japanese and emoji use the system font.
- Digits in counting clocks: one box per digit, because this font's digits have different widths.
- Horizontal swipe widget: tapping anywhere (`tap_full`) opens the app; control buttons are placed after it so they sit on top.
