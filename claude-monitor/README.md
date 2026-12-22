# Claude Monitor

An app for the Amazfit Bip 6: see your Claude usage (5-hour and 7-day), charts, a summary of today, and which Claude Code sessions are running, finished, or waiting for you.

| Swipe up/down | What's there |
|---|---|
| `Usage` | 5-hour and 7-day percentages, reset times, session count |
| `Phiên` (Sessions) | Tap a session to see its details; keep swiping to see its last 8 state changes |
| `Biểu đồ 5 giờ, 7 ngày` (5-hour, 7-day charts) | The current usage window, and an estimate of when it will hit 100% |
| `Hôm nay` (Today) | Prompts, sessions, running time, cost, lines changed, number of projects |
| `Dự án` (Projects) | The 5 most expensive projects today |
| `Kết nối` (Connection) | Last success, consecutive errors, a suggested fix, and the **`Làm mới`** (Refresh) and **`Cài đặt`** (Settings) buttons |

Swipe right to go back. The swipe widget gives a quick look at usage, session count, the session that has been waiting longest, and how old the data is; it only shows the numbers the app saved last.

**`Cài đặt`** on the watch: poll the Mac every 10 to 60 seconds; vibrate when a session is waiting for you, when a session finishes, and when 5-hour or 7-day usage reaches a level you pick (once per level until the reset); show or hide each screen. **It only vibrates while the app is open.**

```
Claude Code hook + status line -> ~/.claude-monitor -> server on the Mac -> phone (Zepp app) -> watch
```

Only these are stored and sent: session id, project folder name, state, timestamps, model name, and the numbers (usage, context, cost, time, line counts). No prompts, code, or paths. Usage samples are kept for about 8 days, state changes for 3 days, and per-session cost for 14 days.

## 1. Add the hook and status line

```
node mac/setup.mjs                     # dry run: only prints what would be added
node mac/setup.mjs --apply             # back up, then write to ~/.claude/settings.json
node mac/setup.mjs --remove --apply    # remove exactly what was added
```

Then start a new Claude Code session. Requires Node 24.2 and Claude Code 2.1.335 or later (because of `Interrupt`).

Everything else in the file is left as it is. If you already have a different status line, the command stops: pick `--replace-statusline` to replace it, or `--keep-statusline` to add only the hooks (then you get no usage or cost). `--remove` does not restore your old status line on its own; get it back from the `.backup-...` file next to it. The backup contains everything in your settings, so don't commit it. To use a different file: `--file=...`.

Upgrading from 1.2: the hooks haven't changed; just restart the server and reinstall the app.

| State | When |
|---|---|
| `chờ bạn` (waiting for you) | A permission request (Claude Code reports it after about 6 seconds), a question for you, or a turn that stopped because of an API error |
| `đang chạy` (running) | From when you send a prompt, or while a subagent is still running in the background |
| `xong` (done) | Claude has finished replying, or you pressed Esc |

Usage is only available on the Pro, Max or Ultra plans, after the session's first response, and it only updates while Claude Code on this Mac is in use. Sessions running on the web don't show up here.

Closing a session makes it disappear. A session that dies unexpectedly hides itself after 2 hours (if running) or 12 hours (otherwise).

### How the numbers are calculated

- **Estimate**: uses the rate over the last 1 hour (5-hour window) or 24 hours (7-day window). Only shown once there are at least 3 samples spanning 20 minutes, or 6 hours.
- **Cost**: the API price as estimated by Claude Code, not what you actually pay. Cost incurred around midnight is counted toward the day of the next update. An old session that is reopened and was never recorded on this machine is only counted from that point on.
- **Running time**: time when at least one session is running; several sessions at once are only counted once.
- **Sessions**: every `/clear` starts a new session. Two folders with the same name are merged into one project.

## 2. Run the server

```
node mac/server.mjs          # this machine only (127.0.0.1)
node mac/server.mjs --lan    # open to the LAN, prints the URL to use
```

The first time, the server prints a token; after that, find it in `~/.claude-monitor/token`. To change the token: delete that file and restart the server. To change the port: `--port=9000`. Ctrl+C to stop.

The server has to keep running for the watch to get new numbers: close the terminal and the watch only has the old numbers. The server is read-only, requires the token, and with `--lan` only listens on the Mac's Wi-Fi IP; it is not exposed to the internet.

### Run in the background, without a terminal (optional)

macOS starts the server every time you log in and restarts it if it stops. Create `~/Library/LaunchAgents/local.claude-monitor.plist`, replacing the two paths with the output of `command -v node` and the real path to this folder:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>local.claude-monitor</string>
  <key>ProgramArguments</key>
  <array>
    <string>/duong/dan/toi/node</string>
    <string>/duong/dan/toi/claude-monitor/mac/server.mjs</string>
    <string>--lan</string>
  </array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>/tmp/claude-monitor.log</string>
  <key>StandardErrorPath</key><string>/tmp/claude-monitor.log</string>
</dict>
</plist>
```

```
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/local.claude-monitor.plist   # start
launchctl kickstart -k gui/$(id -u)/local.claude-monitor                             # restart, e.g. after changing networks
launchctl bootout gui/$(id -u)/local.claude-monitor                                  # stop for good
```

Stop any server you started by hand before enabling this, or the two servers will fight over one port. The URL is in `/tmp/claude-monitor.log`.

### When the Mac's IP changes

`--lan` picks up the Wi-Fi IP when the server starts. If you change networks or the router hands out a new IP, you have to restart the server and enter the new URL in Zepp. Avoid this by giving the Mac a fixed IP in the router, or by using Tailscale (see below), which also works when the Mac and the phone are not on the same network.

## 3. Install the app and enter the settings

`npm install`, then `zeus preview` and scan the QR code as with `terminal-face`. In the Zepp app, open Claude Monitor's settings and enter the URL and token.

Open the app on the watch. The `Kết nối` screen shows how long the phone takes to reach the Mac, and how long the full round trip takes.

| Watch shows | Meaning |
|---|---|
| `Chưa cấu hình` (Not configured) | URL or token is missing |
| `Sai token` (Wrong token) | The server was reached, but the token doesn't match (401) |
| `Không tới được Mac` (Can't reach Mac) | Server is off, wrong URL, different Wi-Fi, or the phone blocks http |
| `Mac không trả lời` (Mac not responding) | Timed out: the Mac is asleep, wrong IP, or a firewall |
| `Server đã tắt` (Server is off) | Tailscale answered but the server didn't (HTTP 502) |
| `Phản hồi lạ` (Unexpected response) | Something answered, but not correctly: wrong URL or port |
| `Mất kết nối điện thoại` (Lost phone connection) | The watch can't reach the Zepp app |

## If you only see sessions but no usage

The Mac sends everything, but the Zepp app (seen on iPhone) keeps running the phone-side code from the first install, even after uninstalling and reinstalling. The `Kết nối` screen has a line `ĐT <phiên bản> nhận: …`; if that line is missing, the phone is running old code. The fix that worked: change `appId` in `app.json` to a new number, uninstall the old app, reinstall, and enter the URL and token again.

## If http on the LAN is blocked

The Zepp docs don't say whether `http://` works. Open the URL in the phone's browser: if you see `{"error":"unauthorized"}` but the watch still shows `Không tới được Mac`, then most likely the Zepp app is blocking http or doesn't have Local Network permission (iPhone).

In that case, use Tailscale on both the Mac and the phone, and run the server without `--lan`:

```
node mac/server.mjs
tailscale serve 8787
```

Enter the `https://<máy>.<tailnet>.ts.net` URL that the command prints.

## Security

- `--lan` uses unencrypted http: anyone on the same network can read the token and project names. Only use it on a network you trust.
- Don't expose the server to the public internet: no port forwarding, no `tailscale funnel`.
