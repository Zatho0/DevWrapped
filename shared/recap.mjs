export const YEAR = 2026
export const FROM = `${YEAR}-01-01T00:00:00.000Z`
const END = `${YEAR}-12-31T23:59:59.999Z`
const DAY = 86_400_000

export function normalizeLogin(value) {
  const login = String(value ?? '').trim().replace(/^@/, '').toLowerCase()
  return /^(?=.{1,39}$)[a-z0-9]+(?:-[a-z0-9]+)*$/.test(login) ? login : null
}

export function loginFromProfileInput(value) {
  const login = normalizeLogin(value)
  if (login) return login

  try {
    const url = new URL(value.trim())
    if (url.origin !== 'https://github.com' || url.username || url.password) return null
    const profile = /^\/([a-z0-9-]+)\/?$/i.exec(url.pathname)
    return normalizeLogin(profile?.[1])
  } catch {
    return null
  }
}

export function yearWindow(now = new Date()) {
  const snapshot = now.toISOString()
  if (snapshot < FROM) return null
  return { from: FROM, to: snapshot < END ? snapshot : END }
}

export function summarize({ login, collection, from, to }) {
  const days = collection.contributionCalendar.weeks
    .flatMap(week => week.contributionDays)
    .filter(day => day.date >= from.slice(0, 10) && day.date <= to.slice(0, 10))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(({ date, contributionCount }) => ({ date, count: contributionCount }))

  const data = {
    login,
    year: YEAR,
    from,
    to,
    total: 0,
    activeDays: 0,
    longestStreak: 0,
    peakDay: null,
    breakdown: {
      commits: collection.totalCommitContributions,
      pullRequests: collection.totalPullRequestContributions,
      issues: collection.totalIssueContributions,
      reviews: collection.totalPullRequestReviewContributions,
    },
    days,
  }

  let streak = 0
  let lastActive = -Infinity
  for (const day of days) {
    if (day.count === 0) continue
    const timestamp = Date.parse(day.date)
    streak = timestamp - lastActive === DAY ? streak + 1 : 1
    lastActive = timestamp
    data.total += day.count
    data.activeDays += 1
    data.longestStreak = Math.max(data.longestStreak, streak)
    if (!data.peakDay || day.count > data.peakDay.count) data.peakDay = day
  }

  return data
}
