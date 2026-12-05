const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' })
export const printDate = value => dateFormat.format(new Date(value))
export const number = value => new Intl.NumberFormat('en-US').format(value)
export const initials = login => login.slice(0, 2).toUpperCase()

export const THEMES = {
  lilac: {
    name: 'Lilac', paper: '#ede4ff', ink: '#24203b', accent: '#52338e',
    heat: ['#e1d4f5', '#c4aff2', '#a88aea', '#7952c9', '#462985'],
  },
  midnight: {
    name: 'Midnight', paper: '#161d35', ink: '#f1f3ff', accent: '#c4bbff',
    heat: ['#29334e', '#49567d', '#677cc1', '#879fe9', '#c4bbff'],
  },
  apricot: {
    name: 'Apricot', paper: '#fff0df', ink: '#4b251e', accent: '#973e2c',
    heat: ['#f5dece', '#efbe9e', '#e5845c', '#ba573a', '#8e392a'],
  },
}

export const CARD_SIZES = {
  landscape: { label: 'Landscape', width: 1200, height: 630 },
  portrait: { label: 'Portrait', width: 1080, height: 1920 },
}

export function monthlyActivity({ from, to, days }) {
  const first = new Date(from)
  const months = Array.from({ length: new Date(to).getUTCMonth() - first.getUTCMonth() + 1 }, (_, index) => {
    const date = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + index, 1))
    return { name: monthFormat.format(date), count: 0 }
  })

  for (const { date, count } of days) {
    const month = months[Number(date.slice(5, 7)) - 1 - first.getUTCMonth()]
    if (month) month.count += count
  }

  const peak = months.reduce((best, month) => month.count > (best?.count ?? 0) ? month : best, null)
  return { months, peak }
}

export function shareUrl(login) {
  const url = new URL('/', window.location.origin)
  url.searchParams.set('user', login.toLowerCase())
  return url.toString()
}

export function heatColor(count, theme = THEMES.lilac) {
  if (!count) return theme.heat[0]
  if (count < 4) return theme.heat[1]
  if (count < 10) return theme.heat[2]
  if (count < 20) return theme.heat[3]
  return theme.heat[4]
}

export function weeksFor({ from, days }) {
  const start = new Date(from)
  start.setUTCDate(start.getUTCDate() - start.getUTCDay())
  const weeks = Array.from({ length: 53 }, () => Array(7).fill(null))
  for (const day of days) {
    const offset = Math.round((Date.parse(day.date) - start.getTime()) / 86_400_000)
    if (offset >= 0 && offset < 371) weeks[Math.floor(offset / 7)][offset % 7] = day
  }
  return weeks
}

export function loadAvatar(url) {
  if (!url) return null
  return new Promise(resolve => {
    const image = new Image()
    const finish = result => {
      clearTimeout(timer)
      image.onload = null
      image.onerror = null
      resolve(result)
    }
    const timer = setTimeout(() => finish(null), 1_800)
    image.crossOrigin = 'anonymous'
    image.onload = () => finish(image)
    image.onerror = () => finish(null)
    image.src = url
  })
}

export async function drawCard(data, { themeId = 'lilac', format = 'landscape' } = {}) {
  const canvas = document.createElement('canvas')
  const { width, height } = CARD_SIZES[format]
  const theme = THEMES[themeId]
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')

  const fill = (color, x, y, w, h) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  const title = (text, x, y, size, { bold = false, color = theme.ink, maxWidth = width - x - 68 } = {}) => {
    ctx.fillStyle = color
    ctx.font = `${bold ? 'bold ' : ''}${size}px system-ui`
    ctx.fillText(text, x, y, maxWidth)
  }
  const avatar = await loadAvatar(data.avatarUrl)
  const drawAvatar = (x, y, size) => {
    fill(theme.heat[1], x, y, size, size)
    if (avatar) {
      const crop = Math.min(avatar.naturalWidth, avatar.naturalHeight)
      ctx.drawImage(avatar, (avatar.naturalWidth - crop) / 2, (avatar.naturalHeight - crop) / 2, crop, crop,
        x, y, size, size)
    } else {
      title(initials(data.login), x + size * .18, y + size * .68, size * .42, { bold: true, maxWidth: size * .66 })
    }
  }
  const project = data.featuredProject
  const weekday = data.peakWeekday
  const drawProject = (x, y, w, h, large = false) => {
    fill(theme.heat[0], x, y, w, h)
    const pad = large ? 26 : 20
    title('Most active public repo', x + pad, y + (large ? 42 : 30), large ? 29 : 19)
    title(project.name, x + pad, y + (large ? 104 : 70), large ? 49 : 34, { bold: true, maxWidth: w - 2 * pad })
    title(`${number(project.commits)} ${project.commits === 1 ? 'commit' : 'commits'} this year`, x + pad,
      y + (large ? 154 : 104), large ? 28 : 20)
  }
  const calendar = (x, y, step, size) => {
    weeksFor(data).forEach((week, column) => week.forEach((day, row) => {
      if (!day) return
      ctx.fillStyle = heatColor(day.count, theme)
      ctx.beginPath()
      ctx.roundRect(x + column * step, y + row * step, size, size, 4)
      ctx.fill()
    }))
  }
  const date = `Jan 1 – ${printDate(data.to)}, ${data.year} UTC`
  const { peak } = monthlyActivity(data)
  fill(theme.paper, 0, 0, width, height)

  if (format === 'portrait') {
    fill(theme.accent, 0, 0, width, 24)
    drawAvatar(72, 84, 134)
    title('DevWrapped', 232, 150, 52, { bold: true })
    title(`@${data.login}`, 232, 202, 44)
    title('Your year', 64, 392, 139, { bold: true })
    title('in code.', 64, 520, 139, { bold: true })
    title(number(data.total), 60, 778, 220, { bold: true, color: theme.accent })
    title('contributions in your GitHub graph', 72, 849, 38)
    if (project) drawProject(72, 905, width - 144, 182, true)
    const calendarY = project ? 1138 : 980
    calendar(72, calendarY, 17.7, 14)

    const metric = (label, value, x, y) => {
      fill(theme.heat[1], x, y - 64, 434, 2)
      title(value, x, y, 56, { bold: true, maxWidth: 434 })
      title(label, x, y + 46, 31, { maxWidth: 434 })
    }
    const metricsY = calendarY + 268
    metric('Active days', number(data.activeDays), 72, metricsY)
    metric('Longest streak', `${number(data.longestStreak)} days`, 574, metricsY)
    if (weekday) metric('Most active weekday', weekday.name, 72, metricsY + 176)
    if (peak) metric('Busiest month', peak.name, 574, metricsY + 176)
    title(date, 72, 1812, 32)
    title('Source: GitHub contribution graph', 72, 1861, 28)
  } else {
    fill(theme.accent, 0, 0, width, 26)
    drawAvatar(70, 53, 89)
    title('DevWrapped', 177, 86, 29, { bold: true })
    title(String(data.year), 1030, 89, 34, { bold: true })
    title(`@${data.login}`, 177, 126, 28, { maxWidth: 785 })
    title(number(data.total), 62, 269, 126, { bold: true, color: theme.accent, maxWidth: project ? 565 : 1030 })
    title('contributions in your GitHub graph', 70, 306, 28)
    if (project) drawProject(688, 180, width - 758, 130)
    calendar(70, 341, 20, 16)
    title(`${number(data.activeDays)} active days`, 70, 538, 28, { bold: true })
    title(`${number(data.longestStreak)}-day longest streak`, 350, 538, 28, { bold: true })
    if (weekday) title(`Most active: ${weekday.name}`, 746, 518, 25, { bold: true })
    if (peak) title(`Busiest month: ${peak.name}`, 746, 551, 24)
    title(`${date} · GitHub contribution graph`, 70, 584, 22)
  }

  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('PNG unavailable')
  return new File([blob], `devwrapped-${data.login.toLowerCase()}-${data.year}-${themeId}-${format}.png`, { type: 'image/png' })
}
