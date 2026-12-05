import test from 'node:test'
import assert from 'node:assert/strict'
import { FROM, loginFromProfileInput, normalizeLogin, summarize, yearWindow } from '../shared/recap.mjs'
import { drawCard, heatColor, monthlyActivity, THEMES, weeksFor } from '../src/card.js'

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
  assert.deepEqual(data.peakWeekday, { name: 'Wednesday', count: 6 })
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
  assert.equal(data.peakWeekday, null)
  assert.equal(data.featuredProject, null)
})

test('picks the visible public repo with the most commits and excludes other avatar hosts', () => {
  const collection = makeCollection()
  collection.commitContributionsByRepository = [
    { repository: { visibility: 'PRIVATE', nameWithOwner: 'example/private' }, contributions: { totalCount: 900 } },
    { repository: { visibility: 'INTERNAL', nameWithOwner: 'example/internal' }, contributions: { totalCount: 600 } },
    { repository: { visibility: 'PUBLIC', nameWithOwner: 'example/one' }, contributions: { totalCount: 1 } },
    { repository: { visibility: 'PUBLIC', nameWithOwner: 'org/project' }, contributions: { totalCount: 13 } },
  ]
  const base = { login: 'example', collection, from: FROM, to }
  const data = summarize({ ...base, avatarUrl: 'https://avatars.githubusercontent.com/u/123?v=4' })
  assert.deepEqual(data.featuredProject, { name: 'org/project', commits: 13 })
  assert.equal(data.avatarUrl, 'https://avatars.githubusercontent.com/u/123?v=4')
  assert.equal(summarize({ ...base, avatarUrl: 'https://avatars.githubusercontent.com.example/u/123' }).avatarUrl, null)
})

test('adds contributions from matching weekdays and resolves ties starting on Monday', () => {
  const collection = makeCollection(
    ['2026-01-02', 7], ['2026-01-05', 4], ['2026-01-12', 3],
  )
  const data = summarize({ login: 'example', collection, from: FROM, to: '2026-01-12T23:59:59Z' })
  assert.deepEqual(data.peakWeekday, { name: 'Monday', count: 7 })
})

test('busiest month uses calendar counts, excludes future months and picks the earliest tie', () => {
  const data = {
    from: FROM,
    to: '2026-03-05T00:00:00.000Z',
    days: [{ date: '2026-01-03', count: 8 }, { date: '2026-03-01', count: 8 }],
  }
  assert.deepEqual(monthlyActivity(data), {
    months: [{ name: 'January', count: 8 }, { name: 'February', count: 0 }, { name: 'March', count: 8 }],
    peak: { name: 'January', count: 8 },
  })
  assert.equal(monthlyActivity({ ...data, days: [] }).peak, null)
})

test('PNG rendering selects the theme and dimensions and writes a shareable filename', async t => {
  const labels = []
  const fills = []
  const context = {
    fillRect() { fills.push(this.fillStyle) },
    fillText(text) { labels.push(text) },
    beginPath() {},
    roundRect() {},
    fill() {},
    drawImage(image) { assert.equal(image.crossOrigin, 'anonymous') },
  }
  const canvas = {
    getContext: () => context,
    toBlob: callback => callback(new Blob(['PNG fixture'], { type: 'image/png' })),
  }
  const oldDocument = globalThis.document
  t.after(() => {
    if (oldDocument) globalThis.document = oldDocument
    else delete globalThis.document
  })
  globalThis.document = { createElement: tag => {
    assert.equal(tag, 'canvas')
    return canvas
  } }

  const data = summarize({ login: 'example', collection: makeCollection(['2026-01-01', 6]), from: FROM, to })
  const file = await drawCard(data, { themeId: 'midnight', format: 'portrait' })
  assert.equal(canvas.width, 1080)
  assert.equal(canvas.height, 1920)
  assert.equal(file.name, 'devwrapped-example-2026-midnight-portrait.png')
  assert.equal(file.type, 'image/png')
  assert.ok(labels.includes('January'))
  assert.ok(labels.includes('Thursday'))
  assert.ok(labels.includes('EX'))
  assert.equal(fills[0], THEMES.midnight.paper)
  assert.equal(heatColor(6, THEMES.midnight), THEMES.midnight.heat[2])

  const oldImage = globalThis.Image
  t.after(() => {
    if (oldImage) globalThis.Image = oldImage
    else delete globalThis.Image
  })
  globalThis.Image = class {
    naturalWidth = 128
    naturalHeight = 128
    set src(value) {
      assert.equal(value, 'https://avatars.githubusercontent.com/u/123')
      this.onload()
    }
  }
  await drawCard({
    ...data,
    avatarUrl: 'https://avatars.githubusercontent.com/u/123',
    featuredProject: { name: 'org/project', commits: 6 },
  })
  assert.ok(labels.includes('org/project'))
  assert.ok(labels.includes('Most active: Thursday'))
  assert.equal(canvas.width, 1200)
  assert.equal(canvas.height, 630)
})
