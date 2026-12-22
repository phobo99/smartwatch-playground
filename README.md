# smartwatch-playground

**Personal project.** Mini apps and watch faces I made for my own Amazfit Bip 6
(Zepp OS, 390x450). It is published only as a personal archive: no support, no
releases, and it is not affiliated with Zepp Health, Amazfit or Anthropic.

![Screens](design/preview.png)

| Folder | What it is |
|---|---|
| `terminal-face` | Watch face in a terminal style, with the Vietnamese lunar date |
| `aurora-face` | Watch face with a moon phase, step ring and editable complications |
| `dev-focus` | Pomodoro timer with break exercises and 20-20-20 eye reminders |
| `lunar-calendar` | Vietnamese lunar calendar, events, checklists, "call home" reminders |
| `claude-monitor` | Claude Code usage and session status on the wrist (with a small Mac server) |
| `water` | Water intake tracker |
| `habits` | Daily habits and a yearly reading goal |
| `money` | Spending log in VND and bill reminders |
| `fun` | Countdowns, random pickers, dice and a daily quiz |
| `vocab` | English vocabulary with spaced repetition |
| `pet` | A virtual pet whose mood follows steps, sleep and stand hours |
| `pr-radar` | GitHub pull requests at a glance |
| `mac-link` | Job-done alerts, meetings and a few Mac controls (with a Mac server) |
| `design` | Shared look: theme, icons, asset and mockup scripts |

Each folder has its own README (in Vietnamese) with setup steps. Build and
install with the Zeus CLI: `cd <folder> && zeus preview`.

## Third-party material

- Fonts: Be Vietnam Pro and JetBrains Mono, both under the SIL Open Font
  License 1.1 (`OFL.txt` next to each copy).
- Lunar calendar: own implementation of Ho Ngoc Duc's published algorithm.
