# Mac Link

An app for the Amazfit Bip 6 that connects to your Mac through your phone: see which commands just finished, the next meeting in Calendar, control a few things on the Mac, view and check off lists, and take quick notes.

```
Mac (node mac/server.mjs, port 8788) <- phone (Zepp app) <- watch
```

The watch doesn't talk to the Mac directly. The app only polls the Mac while it is open (every 15 seconds by default); close the app and it stops polling and stops vibrating.

## Screens

Swipe up/down to change screens; the dots on the right show which screen you're on. Swipe right to go back.

| Screen | What's there |
|---|---|
| `Việc chạy xong` (Finished jobs) | The 4 latest commands: ✓ done or ✗ failed (exit code), running time, finish time |
| `Lịch hôm nay` (Today's calendar) | The next meeting: title, time, minutes remaining (during a meeting, the minutes left in that meeting), and the 3 meetings after it |
| `Điều khiển Mac` (Mac control) | Lock screen, turn off display, mute/unmute, play/pause, volume down, volume up. Lock screen and turn off display need a confirmation tap |
| `Danh sách` (Lists) | Up to 4 lists; tap to open, tap each line to check or uncheck it |
| `Ghi nhanh` (Quick note) | 4 preset phrases: `Gọi lại` (Call back), `Xem lại PR` (Review PR), `Mua đồ` (Shopping), `Ý tưởng` (Idea). Tapping one writes it to `notes.md` on the Mac with the time |
| `Kết nối` (Connection) | Status, last success, consecutive errors, and the **`Làm mới`** (Refresh) and **`Cài đặt`** (Settings) buttons |

**Widget** (swipe sideways from the watch face): countdown to the next meeting, the latest finished command, volume, and how old the data is. The widget can't poll the Mac on its own; it uses the numbers the app saved last, and only the countdown follows the clock. Tap to open the app.

**`Cài đặt`** on the watch: poll the Mac every 10/15/30/60 seconds; vibrate when a job finishes: for every job, only on failure, or off. The first time you open the app, it doesn't vibrate for old jobs.

## 1. Run the server on the Mac

Requires Node 24.

```
node mac/server.mjs          # this machine only (127.0.0.1)
node mac/server.mjs --lan    # open to the LAN, prints the URL to use
```

The first time, the server prints a token; after that the token is in `~/.mac-link/token` (permissions 0600). To change the token: delete that file and restart. To change the port: `--port=9000`. Ctrl+C to stop. The server doesn't start on its own when the machine boots; if you want that, add it to whatever tool you prefer.

The data folder is `~/.mac-link` (set `MAC_LINK_DIR` to use a different location):

| File | What it is |
|---|---|
| `token` | Created by the server |
| `jobs.jsonl` | Commands that have finished (keeps about the 50 most recent lines) |
| `lists/<tên>.json` | The lists |
| `notes.md` | Notes from the watch |
| `ntfy` | Not there by default. Only if you create it yourself (see below) |

## 2. Install the app and enter the settings

`npm ci`, then `zeus preview` and scan the QR code as with the other apps. In the Zepp app, open Mac Link's settings and enter the URL (the `URL` line the server prints) and the token.

## Finished jobs

```
node mac/notify.mjs -- npm test
node mac/notify.mjs --name=build -- zsh -c 'npm run build && npm test'
```

The command runs normally in Terminal; when it finishes, its name, running time and exit code are recorded, and `notify.mjs` exits with the command's exact exit code. The default name is only the first 2 words (`npm test`) so that arguments such as tokens aren't sent anywhere; for a different name, use `--name=`. The command doesn't run through a shell, so aliases, shell functions, `&&` or `|` need to be wrapped in `zsh -c '...'`.

A short function for `~/.zshrc` (fix the path):

```zsh
xong() { node /path/to/smartwatch-playground/mac-link/mac/notify.mjs -- "$@"; }
# usage: xong cargo build
```

### Push notifications through ntfy (optional, off by default)

[ntfy](https://ntfy.sh) is an **external service**: messages go through their server (or an ntfy server you host yourself) to the ntfy app on your phone, even when the watch app is closed. Anyone who knows the topic name can read the messages, so pick a name that's hard to guess.

To turn it on, create a file that contains exactly one topic URL:

```
echo 'https://ntfy.sh/ten-topic-kho-doan' > ~/.mac-link/ntfy
```

It only sends one line: `Xong: <tên> (<thời gian>)` or `Lỗi: <tên> (<thời gian>)`. Nothing else is sent. Delete the file to turn it off. If ntfy fails or can't be reached, the command still finishes as usual.

## Calendar

Reads the macOS calendar through EventKit (`mac/calendar.jxa.js`), read-only. It only takes the title, start time and end time of timed meetings still left today; it doesn't take attendees, notes, locations or links. It re-reads at most once a minute.

The first time, macOS asks for Calendar permission for the app running the server (Terminal, iTerm...). The easiest way: run this once in Terminal and click **Allow**:

```
node mac/calendar.mjs
```

If the watch shows **`Chưa có quyền Lịch`** (No Calendar permission), go to System Settings › Privacy & Security › Calendars, turn on **Full Access** for Terminal, then restart the server.

## Mac control

There are exactly 7 actions in `mac/control.mjs`; each one is a fixed command, doesn't go through a shell, and takes no text from the request. Unknown commands are rejected on both the phone and the Mac.

| Button | How it works | Permission needed |
|---|---|---|
| Lock screen | macOS lock; if that fails, the Ctrl+Cmd+Q shortcut | May need Accessibility |
| Turn off display | `pmset displaysleepnow` | No |
| Mute / unmute, volume down, volume up | AppleScript `set volume` | No |
| Play / pause | Simulates the Play/Pause key (any player, including YouTube) | Accessibility |

If the watch shows **`Mac chưa cho phép`** (Mac hasn't allowed it), go to System Settings › Privacy & Security › Accessibility and turn it on for Terminal (the app running the server).

## Lists and notes

```
node mac/list.mjs add đi-chợ Sữa tươi
node mac/list.mjs remove đi-chợ 2          # by position number, or by text
node mac/list.mjs clear đi-chợ --done      # remove checked lines; without --done it deletes everything
node mac/list.mjs show [đi-chợ]
```

Or write the file `~/.mac-link/lists/đi-chợ.json` yourself: `["Sữa", "Trứng"]` or `[{"text": "Sữa", "done": true}]`. List names may only contain letters, digits, `-` and `_` (up to 24); on the watch, `đi-chợ` shows as `Đi chợ`. Up to 4 lists, 40 lines per list, 60 characters per line.

A quick note adds one line to `~/.mac-link/notes.md`, for example `- 2026-12-22 14:05 Gọi lại`.

## Errors on the watch

| Watch shows | Meaning |
|---|---|
| `Chưa cấu hình` (Not configured) | URL or token is missing |
| `Sai token` (Wrong token) | The server was reached, but the token doesn't match |
| `Không tới được Mac` (Can't reach Mac) | Server is off, wrong URL, different Wi-Fi, or the phone blocks http |
| `Mac không trả lời` (Mac not responding) | Timed out: the Mac is asleep, wrong IP, or a firewall |
| `Phản hồi lạ` (Unexpected response) | Something answered, but it isn't this server |
| `Mất kết nối điện thoại` (Lost phone connection) | The watch can't reach the Zepp app |

When there's an error, the screens still show the old numbers along with the time they were fetched.

## Limitations

- It only updates and vibrates while the app is open; to find out while the app is closed, use ntfy.
- http on the LAN is unencrypted: anyone on the same network can capture the token. Only use it on a trusted network, or through Tailscale (https).
- The calendar only has today's timed meetings; all-day events are skipped.
- Checking off list items matches by text: if two lines are identical, the first one gets checked first.

## Testing

`npm test`. The tests use a temp folder, a fake ntfy server, a fake calendar and fake control commands; they don't touch `~/.mac-link`, the real Calendar, or the real volume.
