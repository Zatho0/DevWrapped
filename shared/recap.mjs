export const YEAR = 2026
export const FROM = `${YEAR}-01-01T00:00:00.000Z`
const END = `${YEAR}-12-31T23:59:59.999Z`
const DAY = 86_400_000
export const PROJECT_REPO_LIMIT = 25
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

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

function publicAvatar(value) {
  try {
    const url = new URL(value)
    if (url.origin === 'https://avatars.githubusercontent.com' && !url.username && !url.password) return url.href
  } catch {
    // Missing or malformed avatars use initials.
  }
  return null
}

function featuredProject(groups = []) {
  let best = null
  for (const { repository, contributions } of groups) {
    const name = repository?.nameWithOwner
    const commits = contributions?.totalCount
    if (repository?.visibility !== 'PUBLIC' || !name || !Number.isSafeInteger(commits) || commits < 1) continue
    if (!best || commits > best.commits || (commits === best.commits && name.localeCompare(best.name) < 0)) {
      best = { name, commits }
    }
  }
  return best
}

export function summarize({ login, avatarUrl, collection, from, to }) {
  const days = collection.contributionCalendar.weeks
    .flatMap(week => week.contributionDays)
    .filter(day => day.date >= from.slice(0, 10) && day.date <= to.slice(0, 10))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(({ date, contributionCount }) => ({ date, count: contributionCount }))

  const data = {
    login,
    avatarUrl: publicAvatar(avatarUrl),
    featuredProject: featuredProject(collection.commitContributionsByRepository),
    year: YEAR,
    from,
    to,
    total: 0,
    activeDays: 0,
    longestStreak: 0,
    peakDay: null,
    peakWeekday: null,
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
  const weekdays = WEEKDAYS.map(name => ({ name, count: 0 }))
  for (const day of days) {
    if (day.count === 0) continue
    const timestamp = Date.parse(day.date)
    streak = timestamp - lastActive === DAY ? streak + 1 : 1
    lastActive = timestamp
    data.total += day.count
    weekdays[(new Date(timestamp).getUTCDay() + 6) % 7].count += day.count
    data.activeDays += 1
    data.longestStreak = Math.max(data.longestStreak, streak)
    if (!data.peakDay || day.count > data.peakDay.count) data.peakDay = day
  }

  data.peakWeekday = weekdays.reduce((best, weekday) => weekday.count > (best?.count ?? 0) ? weekday : best, null)
  return data
}
