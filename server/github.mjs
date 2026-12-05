import { normalizeLogin, PROJECT_REPO_LIMIT, summarize, yearWindow } from '../shared/recap.mjs'

const QUERY = `
  query DevWrapped($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      login
      avatarUrl(size: 128)
      contributionsCollection(from: $from, to: $to) {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        totalPullRequestReviewContributions
        commitContributionsByRepository(maxRepositories: ${PROJECT_REPO_LIMIT}) {
          repository { nameWithOwner visibility }
          contributions(first: 1) { totalCount }
        }
        contributionCalendar {
          weeks { contributionDays { date contributionCount } }
        }
      }
    }
  }
`

const errors = {
  invalid: [400, 'Enter a valid GitHub username.'],
  method: [405, 'Use GET to request a recap.'],
  missing: [404, 'We couldn’t find a GitHub user with that name.'],
  setup: [503, 'Live GitHub data is unavailable. The site owner needs to configure a public-data GitHub token.'],
  unavailable: [502, 'GitHub couldn’t return this recap. Try again shortly.'],
  limited: [429, 'Too many requests. Try again in a little while.'],
  upcoming: [409, 'The 2026 recap is available once the year starts.'],
}

function failure(key, extra = {}) {
  const [status, error] = errors[key]
  return Response.json({ error }, {
    status,
    headers: { 'Cache-Control': 'no-store', ...extra },
  })
}

export function createHandler({
  getToken = () => process.env.GITHUB_TOKEN,
  fetchGitHub = globalThis.fetch,
  now = () => new Date(),
} = {}) {
  const pending = new Map()
  const cache = new Map()
  let retryAt = 0

  async function lookup(login, token, window, current) {
    try {
      const response = await fetchGitHub('https://api.github.com/graphql', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          'User-Agent': 'DevWrapped',
        },
        redirect: 'error',
        signal: AbortSignal.timeout(8_000),
        body: JSON.stringify({ query: QUERY, variables: { login, ...window } }),
      })
      const scopes = response.headers.get('x-oauth-scopes')
      const reset = Number(response.headers.get('x-ratelimit-reset')) * 1000
      const retryAfter = Number(response.headers.get('retry-after')) * 1000
      const exhausted = response.headers.get('x-ratelimit-remaining') === '0'
      if (response.status === 401) return failure('setup')
      if (scopes?.trim()) return failure('setup')
      if (!response.ok && response.status !== 403 && response.status !== 429) return failure('unavailable')
      const result = await response.json().catch(() => null)
      const rateError = result?.errors?.some(error =>
        error.type === 'RATE_LIMITED' || /rate limit/i.test(error.message ?? ''))
      if (exhausted || response.status === 429 || rateError || (response.status === 403 && retryAfter)) {
        const resume = retryAfter > 0 ? current + retryAfter : exhausted ? reset : 0
        retryAt = Math.max(retryAt, resume > current ? resume : current + 60_000)
        if (!response.ok || result?.errors?.length || !result?.data?.user) {
          return failure('limited', { 'Retry-After': String(Math.ceil((retryAt - current) / 1000)) })
        }
      }
      if (!response.ok) return failure(response.status === 403 ? 'setup' : 'unavailable')
      if (result?.errors?.length) {
        return result.errors.every(error => error.type === 'NOT_FOUND' && error.path?.[0] === 'user')
          ? failure('missing')
          : failure('unavailable')
      }
      if (result?.data?.user === null) return failure('missing')
      const user = result?.data?.user
      if (!user?.contributionsCollection) return failure('unavailable')

      const data = summarize({ login: user.login, avatarUrl: user.avatarUrl, collection: user.contributionsCollection, ...window })
      if (cache.size >= 256) cache.delete(cache.keys().next().value)
      cache.set(login, { data, expires: current + 20 * 60_000 })
      return success(data)
    } catch {
      return failure('unavailable')
    }
  }

  return async request => {
    if (request.method !== 'GET') return failure('method', { Allow: 'GET' })
    const params = new URL(request.url).searchParams
    const login = normalizeLogin(params.get('user'))
    if (!login || params.getAll('user').length !== 1) return failure('invalid')
    const token = getToken()?.trim()
    // Only accept classic PATs. Several other token types have no OAuth scope header.
    if (!token?.startsWith('ghp_')) return failure('setup')
    const date = now()
    const window = yearWindow(date)
    if (!window) return failure('upcoming')
    const current = date.getTime()
    const cached = cache.get(login)
    if (cached?.expires > current) return success(cached.data)
    if (pending.has(login)) return (await pending.get(login)).clone()
    if (retryAt > current || pending.size >= 8) {
      return failure('limited', { 'Retry-After': String(Math.max(5, Math.ceil((retryAt - current) / 1000))) })
    }
    const job = lookup(login, token, window, current)
    pending.set(login, job)
    try {
      return (await job).clone()
    } finally {
      pending.delete(login)
    }
  }
}

function success(data) {
  return Response.json(data, {
    headers: {
      'Cache-Control': 'public, max-age=60',
      'Netlify-CDN-Cache-Control': 'public, durable, max-age=1200',
      'Netlify-Vary': 'query=user',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
