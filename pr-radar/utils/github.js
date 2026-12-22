// GitHub request, response parsing and error mapping. Runs on the phone, no Zepp APIs here.

const API_URL = 'https://api.github.com/graphql'
const PAGE_SIZE = 15
const MAX_TITLE = 80
const MAX_LONG_TITLE = 200
const MAX_LABELS = 6
const MAX_FILTERS = 6 // GitHub search allows at most five OR operators

const WHO = {
  review: 'review-requested:@me',
  mine: 'author:@me',
  own: 'user:@me -author:@me', // opened by others or bots in the user's repositories
}
const SORT = { updated: 'updated-desc', newest: 'created-desc', oldest: 'created-asc' }

// Fine-grained tokens can read the overall state but not the single checks, so ask only for `state`.
const PR_FIELDS = `number title isDraft createdAt updatedAt reviewDecision
  author { login } repository { nameWithOwner } statusCheckRollup { state }`

const DETAIL_QUERY = `query ($owner: String!, $name: String!, $number: Int!) {
  rateLimit { limit remaining resetAt }
  repository(owner: $owner, name: $name) { pullRequest(number: $number) {
    ${PR_FIELDS}
    state mergeable additions deletions changedFiles totalCommentsCount baseRefName headRefName
    labels(first: ${MAX_LABELS}) { totalCount nodes { name } }
  } }
}`

const CI = {
  SUCCESS: 'passing',
  FAILURE: 'failing',
  ERROR: 'failing',
  PENDING: 'pending',
  EXPECTED: 'pending',
}

export function parseFilter(text) {
  const words = String(text || '').split(/[\s,;]+/).filter(Boolean)
    .map((w) => w.replace(/^https:\/\/github\.com\//i, '').replace(/\/$/, ''))
  const terms = words.filter((w) => /^[\w.-]+(\/[\w.-]+)?$/.test(w))
  return { terms, valid: terms.length === words.length && terms.length <= MAX_FILTERS }
}

const post = (token, query, variables) => ({
  url: API_URL,
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'pr-radar',
  },
  body: JSON.stringify({ query, variables }),
})

// options come from the watch: { lists: ['review', 'mine', 'own'], sort, hideDrafts }
export function buildListRequest(token, terms, options = {}) {
  const lists = Object.keys(WHO).filter((name) => !options.lists || options.lists.includes(name))
  // Advanced search reads a space between repos as AND, so OR is written out.
  const scope = terms.map((t) => (t.includes('/') ? `repo:${t}` : `user:${t}`)).join(' OR ')
  const search = (who, sort) => `is:pr is:open archived:false${options.hideDrafts ? ' draft:false' : ''} ${who}`
    + ` sort:${sort}${scope && ` (${scope})`}`
  const parts = lists.map((name) => ({ name, size: PAGE_SIZE, text: search(WHO[name], SORT[options.sort] || SORT.updated) }))
  // The longest-waiting review may be outside the first page of the sorted list.
  if (lists.includes('review')) parts.push({ name: 'oldest', size: 1, text: search(WHO.review, SORT.oldest) })

  const query = `query (${parts.map((p) => `$${p.name}: String!`).join(', ')}) {
  rateLimit { limit remaining resetAt }
  viewer { login }
  ${parts.map((p) => `${p.name}: search(type: ISSUE_ADVANCED, first: ${p.size}, query: $${p.name}) { ...Found }`).join('\n  ')}
}
fragment Found on SearchResultItemConnection { issueCount nodes { ... on PullRequest { ${PR_FIELDS} } } }`
  return post(token, query, Object.fromEntries(parts.map((p) => [p.name, p.text])))
}

export function buildDetailRequest(token, repo, number) {
  const [owner, name] = repo.split('/')
  return post(token, DETAIL_QUERY, { owner, name, number })
}

const fail = (code, retryAt) => ({ ok: false, error: retryAt ? { code, retryAt } : { code } })

function header(headers, name) {
  const key = Object.keys(headers || {}).find((k) => k.toLowerCase() === name)
  return key === undefined ? undefined : String(headers[key])
}

// When GitHub allows the next request, in ms.
function retryTime(headers, now) {
  const wait = Number(header(headers, 'retry-after'))
  if (wait > 0) return now + wait * 1000
  const reset = Number(header(headers, 'x-ratelimit-reset'))
  if (header(headers, 'x-ratelimit-remaining') === '0' && reset > 0) return reset * 1000
  return now + 60000
}

const seconds = (iso) => Math.floor(Date.parse(iso) / 1000) || 0

function shorten(value, max) {
  const chars = [...String(value || '').normalize('NFC').replace(/\s+/g, ' ').trim()]
  return chars.length > max ? `${chars.slice(0, max - 1).join('')}…` : chars.join('')
}

const DECISION = { APPROVED: 'approved', CHANGES_REQUESTED: 'changes', REVIEW_REQUIRED: 'required' }

// denied: names of the fields GitHub refused to show, so null can be told apart from "nothing".
function parsePr(pr, denied, maxTitle) {
  const state = pr.statusCheckRollup && pr.statusCheckRollup.state
  return {
    repo: pr.repository.nameWithOwner,
    number: pr.number,
    title: shorten(pr.title, maxTitle),
    draft: !!pr.isDraft,
    author: (pr.author && pr.author.login) || 'ghost', // GitHub's name for deleted accounts
    created: seconds(pr.createdAt),
    updated: seconds(pr.updatedAt),
    ci: state ? CI[state] || 'unknown' : denied.includes('statusCheckRollup') ? 'unknown' : 'none',
    decision: DECISION[pr.reviewDecision] || (denied.includes('reviewDecision') ? 'unknown' : 'none'),
  }
}

// Names of the refused fields below one path of the response.
const deniedAt = (errors, path) => errors
  .filter((e) => e.path && path.every((part, i) => String(e.path[i]) === String(part)))
  .map((e) => e.path[path.length]).filter(Boolean)

function parseList(alias, data, errors) {
  const items = []
  ;(data[alias].nodes || []).forEach((pr, i) => {
    if (pr && pr.repository) items.push(parsePr(pr, deniedAt(errors, [alias, 'nodes', i]), MAX_TITLE))
  })
  return { total: data[alias].issueCount, items }
}

function parseLimit(data) {
  const r = data.rateLimit
  return r ? { limit: r.limit, remaining: r.remaining, resetAt: seconds(r.resetAt) * 1000 } : null
}

function parseLists(data, errors) {
  const lists = {}
  for (const name of [...Object.keys(WHO), 'oldest']) {
    if (data[name]) lists[name] = parseList(name, data, errors)
  }
  if (!Object.keys(lists).length) return null
  return { data: lists, login: (data.viewer && data.viewer.login) || '', limit: parseLimit(data) }
}

function parseDetail(data, errors) {
  const pr = data.repository && data.repository.pullRequest
  if (!pr) return null
  const denied = deniedAt(errors, ['repository', 'pullRequest'])
  const labels = pr.labels || { totalCount: 0, nodes: [] }
  return {
    limit: parseLimit(data),
    detail: {
      ...parsePr(pr, denied, MAX_LONG_TITLE),
      state: String(pr.state).toLowerCase(),
      mergeable: String(pr.mergeable).toLowerCase(),
      added: pr.additions,
      removed: pr.deletions,
      files: pr.changedFiles,
      comments: pr.totalCommentsCount,
      base: shorten(pr.baseRefName, 60),
      head: shorten(pr.headRefName, 60),
      labels: labels.nodes.filter(Boolean).map((l) => shorten(l.name, 30)),
      moreLabels: Math.max(0, labels.totalCount - labels.nodes.length),
      denied,
    },
  }
}

// read: turns `data` into the result, or null when the wanted part is missing.
function parseResponse(res, now, read) {
  const { status, headers } = res
  let body = res.body
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body)
    } catch (e) {
      body = null
    }
  }
  const errors = (body && Array.isArray(body.errors) && body.errors) || []
  const messages = [body && body.message, ...errors.map((e) => e.message)].join(' ')

  // Zepp only documents `body`, so also recognise the message when `status` is missing.
  if (status === 401 || /bad credentials/i.test(messages)) return fail('auth')
  const limited = status === 429 || /rate limit/i.test(messages)
    || errors.some((e) => e.type === 'RATE_LIMITED')
    || (status === 403 && header(headers, 'x-ratelimit-remaining') === '0')
  if (limited) return fail('rate', retryTime(headers, now))
  if (status === 403) return fail('forbidden')

  const result = body && body.data && read(body.data, errors)
  if (result) return { ok: true, ...result }
  if (errors.some((e) => e.type === 'NOT_FOUND')) return fail('missing')
  const denied = errors.some((e) => e.type === 'FORBIDDEN') || /not accessible|SAML/i.test(messages)
  return fail(denied ? 'forbidden' : 'github')
}

function withTimeout(promise, ms) {
  let timer
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

// Always resolves. The result never contains the token.
async function send(request, read, { fetch, now = Date.now(), timeout = 20000 }) {
  let res
  try {
    res = await withTimeout(fetch(request), timeout)
  } catch (e) {
    return fail('network')
  }
  try {
    return parseResponse(res, now, read)
  } catch (e) {
    return fail('github')
  }
}

export async function loadPrs({ token, filter, options, ...rest }) {
  if (!token) return fail('no_token')
  const { terms, valid } = parseFilter(filter)
  if (!valid) return fail('filter')
  return send(buildListRequest(token, terms, options), parseLists, rest)
}

export async function loadDetail({ token, repo, number, ...rest }) {
  if (!token) return fail('no_token')
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !Number.isInteger(number)) return fail('missing')
  return send(buildDetailRequest(token, repo, number), parseDetail, rest)
}
