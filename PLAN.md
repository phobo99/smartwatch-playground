# Plan: the remaining apps for the Amazfit Bip 6

**Status 22/12/2026:** dev-focus and lunar-calendar are at 3.1.0, claude-monitor 3.0.3 (new id 27112), pr-radar stays at 3.0.0, terminal-face 2.0.0. Added 8 new folders: water (27105), habits (27106), money (27107), fun (27113), vocab (27114), pet (27110), mac-link (27111, with a server on the Mac), aurora-face (26616, watch face). All have passed tests and compiled, not yet tried on the watch. Usage is in each folder's README. Below is the original plan.

## Order

| Step | Task | Depends on | Run in parallel? |
|---|---|---|---|
| 0 | Install `terminal-face` on the real watch | You sign in to Zepp, scan the QR code | No. This step must pass first |
| 1 | A: Dev Focus, B: Lunar calendar | Step 0 | Yes, 2 subagents |
| 2 | C: Network test (spike) | Step 0 | Yes, at the same time as step 1 |
| 3 | D: PR Radar, E: Claude Code Monitor | C passes | Yes, 2 subagents |
| 4 | Cross-review, you try it on the watch | Each app | Per app |

Step 0 blocks everything: if installing via QR doesn't work, none of the 4 apps can be installed.

## Shared conventions (put into every brief)

- Read `terminal-face/` first: reuse `app.json` (Bip 6 target), `utils/lunar.js`, the color palette and fonts.
- Each subagent only edits its own folder. No commits, no new dependencies without asking.
- Bip 6: 390x450, corner radius 86, 2 buttons, API_LEVEL 4.2, deviceSource 9765120 / 9765121 / 10158337.
- `appType: "app"`, each app has its own `appId`.
- Logic is separated from UI and has `node --test`. Done when tests pass, `zeus build` passes, and there are mockup images.
- Subagents do not sign in on their own and do not scan QR codes. Testing on the real device is done by you.

## A. Dev Focus (`dev-focus/`) - easy

- Pomodoro 50/10: start, pause, skip; count sessions per day; stand-up reminder.
- When time is up it must alert even when the app is closed: `@zos/alarm` wakes the App Service, and the App Service calls `@zos/notification`.
  Do not use `setTimeout` (App Service doesn't support it). A single App Service run is limited to 600 ms.
- Permissions: `device:os.alarm`, `device:os.notification`.
- Store the end time (timestamp), not the remaining seconds, so it is still correct when the app is reopened.
- Tests: state transitions, crossing midnight, reopening the app after time is up.

## B. Lunar calendar (`lunar-calendar/`) - easy

- Today's lunar date (âm lịch), month calendar, countdown to rằm (full-moon day, the 15th of the lunar month), mùng một (the 1st of the lunar month), Tết (Lunar New Year). Add a SecondaryWidget.
- Copy `terminal-face/utils/lunar.js` (already tested). Don't use Zepp's lunar API because it only works when the device is set to Chinese.
- Tests: Tết 2027 = 6/2/2027, Tết 2030 = 2/2/2030, leap month 6/2025.

## C. Network test (`net-probe/`) - do before D and E

Small app: watch -> Side Service (on the phone) -> `fetch`. The Zepp docs don't answer these questions, so they have to be measured:

1. Does `fetch` to `http://` on the LAN work, or only `https://`?
2. When the Zepp app is in the background, does the Side Service still respond?
3. How long does one round trip take?

Write the results to `net-probe/RESULT.md`. If (1) fails: E needs HTTPS (for example Tailscale). If (2) fails: only update when the app is open.

## D. PR Radar (`pr-radar/`) - medium

- The Side Service calls the GitHub API: PRs waiting for review, CI status of your PRs. The watch shows the list and counts.
- Fine-grained token, read-only, only the repos needed. You enter it yourself in the app's Settings page; subagents must not read or write the token.
- The docs don't say whether `settingsStorage` is encrypted, so set a short token expiry.
- Test with fake JSON: empty list, expired token, rate limited, no network.

## E. Claude Code Monitor (`claude-monitor/`) - hard

- Mac: a Claude Code hook writes session status (running / done / waiting for reply) to a small Node server, with a token.
- Watch: list of sessions; vibrates when a session is waiting for a reply, if C shows that background running works.
- Only send the project name and status. Do not send prompts, code or file paths.
- Do not expose the server to the public internet. Editing `~/.claude/settings.json` requires asking first.
- Look up the current hook docs before writing.

## You need to decide

- D: does the company allow personal tokens like this for its repos?
- E: are the Mac and the phone on the same WiFi, and are you OK with installing Tailscale if needed?

## Prompt to get started (once step 0 works)

> Read PLAN.md. Run 3 subagents in parallel for A, B, C, following the shared conventions exactly. When done, check the tests and build of each one yourself and report back.
