import test from 'node:test'
import assert from 'node:assert/strict'
import { FROM, loginFromProfileInput, normalizeLogin, summarize, yearWindow } from '../shared/recap.mjs'
import { weeksFor } from '../src/card.js'

const to = '2026-01-08T12:00:00.000Z'
const makeCollection = (...days) => ({
  totalCommitContributions: 8,
  totalPullRequestContributions: 2,
  totalIssueContributions: 4,
  totalPullRequestReviewContributions: 1,
  contributionCalendar: {
    weeks: [{ contributionDays: days.map(([date, contributionCount]) => ({ date, contributionCount })) }],
  },
})

test('normalizes GitHub handles and rejects invalid input', () => {
  assert.equal(normalizeLogin(' @Octo-Cat '), 'octo-cat')
  for (const invalid of ['', '@', 'a--b', 'a-', 'a_b', 'foo/bar', 'a'.repeat(40)]) {
    assert.equal(normalizeLogin(invalid), null)
  }
})

test('accepts a pasted GitHub profile link without treating a repository or another host as a profile', () => {
  assert.equal(loginFromProfileInput(' @Octo-Cat '), 'octo-cat')
  assert.equal(loginFromProfileInput('https://github.com/Octo-Cat/?tab=repositories'), 'octo-cat')
  for (const invalid of ['https://github.com/owner/repo', 'https://github.com.evil.example/user',
    'https://github.com@evil.example/user', 'https://name@github.com/user', 'http://github.com/user']) {
    assert.equal(loginFromProfileInput(invalid), null)
  }
})

test('2026 begins and ends in UTC and caps at year-end', () => {
  assert.equal(yearWindow(new Date('2025-12-31T23:59:59Z')), null)
  assert.deepEqual(yearWindow(new Date(to)), { from: FROM, to })
  assert.equal(yearWindow(new Date('2027-01-01')).to, '2026-12-31T23:59:59.999Z')
})

test('sums only in-period days, measures consecutive dates and picks the earliest tied peak', () => {
  const collection = makeCollection(
    ['2026-01-07', 6], ['2025-12-31', 99], ['2026-01-01', 6],
    ['2026-01-02', 3], ['2026-01-03', 0], ['2026-01-05', 1], ['2026-01-09', 99],
  )
  const data = summarize({ login: 'example', collection, from: FROM, to })
  assert.equal(data.total, 16)
  assert.equal(data.activeDays, 4)
  assert.equal(data.longestStreak, 2)
  assert.deepEqual(data.peakDay, { date: '2026-01-01', count: 6 })
  assert.equal(data.breakdown.commits, 8)
  const weeks = weeksFor(data)
  assert.equal(weeks[0][3], null)
  assert.equal(weeks[0][4].count, 6)
  assert.equal(weeks[1][1].count, 1)
})

test('supports an empty graph without fabricating a busiest day', () => {
  const data = summarize({ login: 'example', collection: makeCollection(), from: FROM, to })
  assert.equal(data.total, 0)
  assert.equal(data.longestStreak, 0)
  assert.equal(data.peakDay, null)
})
