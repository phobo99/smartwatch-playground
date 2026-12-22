# PR Radar (Amazfit Bip 6)

See the PRs waiting for your review, your own PRs, and PRs opened by other people or bots (for example dependabot) in your repos.
The watch asks the Zepp app on the phone, and the phone calls GitHub over HTTPS. The app does not run in the background.

## Screens and controls

Swipe **up / down** to change screens. Swipe right to go back (system gesture).

| Screen | Content | Tap |
|---|---|---|
| Overview | PR counts, CI chart, longest-waiting PR, last update time | A count: open the list. A PR: open its detail |
| `Chờ bạn review` (Waiting for your review) / `PR của tôi` (My PRs) / `PR khác ở repo tôi` (Other PRs in my repos) | First 3 PRs | A PR: detail. `xem chi tiết` (see details): the full list |
| `Kết nối` (Connection) | Errors, account, response time, remaining GitHub requests | `làm mới` (refresh), `cài đặt` (settings) |

- **PR detail**: author, times, draft, reviews, CI, conflicts, lines of code, file count, comments, labels, branches,
  and a QR code to open the PR on the phone. Data is cached, with a note of how old it is. It asks again after 5 minutes.
- **Swipe screen (widget)**: PR counts, failing CI, longest-waiting PR, last update time. It only shows data the app has saved.

## Settings on the watch

| Item | Default |
|---|---|
| Sort: `mới cập nhật` (recently updated), `cũ nhất` (oldest), `mới nhất` (newest) | `mới cập nhật` |
| Highlight in yellow PRs nobody has updated for 3, 7, 14 or 30 days | 7 days |
| Which lists are shown (at least one) | all three |
| Hide draft PRs | off |
| Vibrate when a refresh finds a new review request, or CI turns to failing | on |
| Auto-refresh every minute (keeps the screen on, uses battery) | off |

The first load when the app opens does not vibrate.

## Installing the app

```
npm install
npm test
zeus build
zeus preview   # scan the QR code with the Zepp app
```

## Creating a GitHub token

1. Company repos: check your company's policy first. The organization may block tokens or require approval.
2. Open GitHub > Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate new token.
3. Expiration: pick something short, for example 30 days.
4. Resource owner: pick the account that holds the repos. One token can only read the private repos of **one** owner.
5. Repository access: select only the repos you need to see.
6. Repository permissions, set only **Read-only**:
   - Pull requests
   - Commit statuses (to see CI status)
   - Metadata (GitHub adds this automatically)
7. Open the Zepp app > PR Radar > settings, and paste the token. Clear the token from the clipboard after pasting.
8. Optionally, fill in a filter: `my-org, someone/repo` (up to 6 entries).

No feature needs extra permissions. If GitHub refuses an item, that item shows `không có quyền` (no permission) or `CI ?`,
and the rest keeps working. The app cannot see the names of individual checks, because fine-grained tokens cannot read the Checks API.

## Security

- The token lives in `settingsStorage` on the phone. The Zepp docs **do not say** whether this storage is encrypted,
  so use a read-only token with few repos and a short expiry.
- The token is only sent to `api.github.com`. The app does not log the token, does not show it again, and does not send it to the watch.
- The watch stores the account name, the latest PR lists, and the details of 20 opened PRs.
- If you lose your phone or suspect the token has leaked: revoke the token on GitHub immediately.

## Limits

- Each list loads at most 15 PRs. The counts are the real totals; the CI chart only counts the loaded PRs.
- "Longest waiting" is measured from the day the PR was opened, not the day you were asked to review.
- The review list includes requests sent to your teams. PRs in repos the token cannot read are not shown.
