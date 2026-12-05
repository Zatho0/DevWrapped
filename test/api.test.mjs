import test from 'node:test'
import assert from 'node:assert/strict'
import { createHandler } from '../server/github.mjs'
import { config } from '../netlify/functions/recap.mjs'

const date = new Date('2026-12-05T13:00:00Z')
const token = 'ghp_test'
const recap = { data: { user: { login: 'OctoCat', avatarUrl: 'https://avatars.githubusercontent.com/u/123', contributionsCollection: {
  totalCommitContributions: 3,
  totalPullRequestContributions: 0,
  totalIssueContributions: 0,
  totalPullRequestReviewContributions: 0,
  commitContributionsByRepository: [
    { repository: { visibility: 'PUBLIC', nameWithOwner: 'org/project' }, contributions: { totalCount: 3 } },
  ],
  contributionCalendar: { weeks: [{ contributionDays: [{ date: '2026-12-01', contributionCount: 3 }] }] },
} } } }
const req = (search = 'user=octocat', method = 'GET') => new Request(`https://test.invalid/api/recap?${search}`, { method })
const make = fetchGitHub => createHandler({ now: () => date, getToken: () => token, fetchGitHub })

test('rejects invalid requests and unconfigured credentials', async () => {
  const handler = createHandler({ getToken: () => '' })
  const results = await Promise.all([handler(req('user=abc_123')), handler(req('user=a&user=b')), handler(req(undefined, 'POST')), handler(req())])
  assert.deepEqual(results.map(result => result.status), [400, 400, 405, 503])
})

test('deduplicates in-flight lookups and caches a successful public result', async () => {
  let calls = 0
  const handler = make(async (url, options) => {
    calls += 1
    assert.equal(url, 'https://api.github.com/graphql')
    assert.equal(options.headers.Authorization, 'Bearer ghp_test')
    assert.match(JSON.parse(options.body).query, /commitContributionsByRepository\(maxRepositories: 25\)/)
    assert.deepEqual(JSON.parse(options.body).variables, {
      login: 'octocat', from: '2026-01-01T00:00:00.000Z', to: date.toISOString(),
    })
    return Response.json(recap)
  })
  const results = await Promise.all([handler(req()), handler(req('user=OctoCat'))])
  results.push(await handler(req()))
  for (const result of results) {
    assert.equal(result.status, 200)
    assert.equal(result.headers.get('Netlify-Vary'), 'query=user')
    assert.match(result.headers.get('Netlify-CDN-Cache-Control'), /durable/)
    const data = await result.json()
    assert.equal(data.total, 3)
    assert.equal(data.avatarUrl, 'https://avatars.githubusercontent.com/u/123')
    assert.deepEqual(data.featuredProject, { name: 'org/project', commits: 3 })
  }
  assert.equal(calls, 1)
})

test('blocks a scoped classic token, including when GitHub returns data', async () => {
  const handler = make(async () => Response.json(recap, { headers: { 'x-oauth-scopes': 'read:user' } }))
  const result = await handler(req())
  assert.equal(result.status, 503)
  assert.equal(result.headers.get('Cache-Control'), 'no-store')
})

test('does not present partial GraphQL data as a recap', async () => {
  const handler = make(async () => Response.json({ ...recap, errors: [{ message: 'Upstream failed' }] }))
  assert.equal((await handler(req())).status, 502)
})

test('distinguishes an unknown account from upstream failures', async () => {
  const handler = make(async () => Response.json({ data: { user: null }, errors: [{ type: 'NOT_FOUND', path: ['user'] }] }))
  assert.equal((await handler(req())).status, 404)
})

test('honors upstream retry-after and Netlify has a Free-compatible per-IP rule', async () => {
  let calls = 0
  const handler = make(async () => {
    calls += 1
    return Response.json({}, { status: 429, headers: { 'Retry-After': '45' } })
  })
  for (const login of ['first', 'second']) {
    const response = await handler(req(`user=${login}`))
    assert.equal(response.status, 429)
    assert.equal(response.headers.get('Retry-After'), '45')
  }
  assert.equal(calls, 1)
  assert.deepEqual(config.rateLimit.aggregateBy, ['ip', 'domain'])
})
