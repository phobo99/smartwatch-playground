// Invented data only.
export const NOW = new Date(2026, 11, 21, 14, 32).getTime()
export const TOKEN = 'fake-token-for-tests'
export const LONG = 'Viết lại toàn bộ bộ đếm thời gian để không bị lệch khi đồng hồ ngủ quá lâu giữa hai lần mở'

const DAY = 86400000
const iso = (daysAgo) => new Date(NOW - daysAgo * DAY).toISOString()
const rollup = (state) => ({ statusCheckRollup: state && { state } })

// opened and updated are ages in days
export const pr = (number, title, repo, opened = 2, updated = 0.1, extra = {}) => ({
  number, title, isDraft: false, createdAt: iso(opened), updatedAt: iso(updated), reviewDecision: null,
  author: { login: 'mai-demo' }, repository: { nameWithOwner: repo }, ...rollup(null), ...extra,
})

export const reply = (body, status = 200, headers = {}) => ({ status, headers, body })
export const list = (nodes, issueCount = nodes.length) => ({ issueCount, nodes })
export const rateLimit = { limit: 5000, remaining: 4987, resetAt: new Date(NOW + 40 * 60000).toISOString() }

const oldest = pr(12, 'Đổi thư viện ngày giờ', 'mai-demo/notes', 34, 20, rollup('SUCCESS'))
const bot = { author: { login: 'dependabot' } }

export const full = {
  data: {
    rateLimit,
    viewer: { login: 'mai-demo' },
    review: list([
      pr(412, 'Thêm trang cài đặt', 'acme-demo/web-shop', 2, 0.02, rollup('SUCCESS')),
      pr(87, LONG, 'acme-demo/mobile-app-with-a-very-long-name', 12, 9, rollup('PENDING')),
      pr(9, 'Sửa lỗi chính tả', 'mai-demo/notes', 3, 0.5, { isDraft: true }),
    ], 5),
    mine: list([
      pr(401, 'Cache kết quả tìm kiếm', 'mai-demo/web-shop', 1, 0.1, { ...rollup('SUCCESS'), reviewDecision: 'APPROVED' }),
      pr(402, LONG, 'mai-demo/web-shop', 6, 1, { ...rollup('FAILURE'), reviewDecision: 'CHANGES_REQUESTED' }),
      pr(403, 'Nâng cấp Node', 'mai-demo/api', 9, 8, rollup('PENDING')),
      pr(404, 'Cập nhật README', 'mai-demo/notes', 40, 40),
      pr(405, 'Bỏ code cũ', 'mai-demo/api', 100, 90, { isDraft: true }),
      pr(406, 'Tăng timeout', 'mai-demo/api', 5, 5, rollup('ERROR')),
      pr(407, 'Thêm log 🚀', 'mai-demo/api', 5, 5, rollup('EXPECTED')),
    ]),
    own: list([
      pr(31, 'Bump vite from 5.4.1 to 5.4.6', 'mai-demo/web-shop', 4, 4, { ...bot, ...rollup('SUCCESS') }),
      pr(30, 'Bump eslint from 9.1.0 to 9.2.0 in /tools', 'mai-demo/notes', 11, 11, { ...bot, ...rollup('FAILURE') }),
    ]),
    oldest: list([oldest], 5),
  },
  errors: [{
    type: 'FORBIDDEN',
    path: ['mine', 'nodes', 4, 'statusCheckRollup'],
    message: 'Resource not accessible by personal access token',
  }],
}
export const empty = {
  data: { rateLimit, viewer: { login: 'mai-demo' }, review: list([]), mine: list([]), own: list([]), oldest: list([]) },
}

export const detail = {
  data: {
    rateLimit,
    repository: {
      pullRequest: {
        ...pr(402, LONG, 'mai-demo/web-shop', 6, 1, { ...rollup('FAILURE'), reviewDecision: 'CHANGES_REQUESTED' }),
        state: 'OPEN', mergeable: 'CONFLICTING', additions: 1240, deletions: 86, changedFiles: 17, totalCommentsCount: 9,
        baseRefName: 'main', headRefName: 'fix/timer-drift-when-the-watch-sleeps',
        labels: { totalCount: 8, nodes: ['bug', 'performance', 'cần xem lại'].map((name) => ({ name })) },
      },
    },
  },
}

// Answers like GitHub: detail queries ask for one repository, list queries search.
export const github = ({ body }) => (body.includes('pullRequest(number') ? reply(detail) : reply(full))
export const memory = (disk = {}) => ({
  disk, getItem: (k, d) => disk[k] ?? d, setItem: (k, v) => { disk[k] = v },
})
