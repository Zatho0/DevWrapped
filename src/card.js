const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
export const printDate = value => dateFormat.format(new Date(value))
export const number = value => new Intl.NumberFormat('en-US').format(value)

export function shareUrl(login) {
  const url = new URL('/', window.location.origin)
  url.searchParams.set('user', login.toLowerCase())
  return url.toString()
}

export function heatColor(count) {
  if (!count) return '#e4daf6'
  if (count < 4) return '#cdbafa'
  if (count < 10) return '#a88aea'
  if (count < 20) return '#7952c9'
  return '#462985'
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

export async function drawCard(data) {
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 630
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')

  ctx.fillStyle = '#ede4ff'
  ctx.fillRect(0, 0, 1200, 630)
  ctx.fillStyle = '#24203b'
  ctx.fillRect(0, 0, 1200, 34)
  const title = (text, x, y, font, maxWidth) => {
    ctx.fillStyle = '#24203b'
    ctx.font = font
    ctx.fillText(text, x, y, maxWidth)
  }
  title('DevWrapped', 69, 92, 'bold 28px system-ui')
  title(String(data.year), 1030, 92, 'bold 34px system-ui')
  title(`@${data.login}`, 70, 155, '26px system-ui', 1000)
  title(number(data.total), 61, 270, 'bold 126px system-ui', 1030)
  title('contributions in your GitHub graph', 70, 308, '28px system-ui')

  weeksFor(data).forEach((week, x) => week.forEach((day, y) => {
    if (!day) return
    ctx.fillStyle = heatColor(day.count)
    ctx.beginPath()
    ctx.roundRect(70 + x * 20, 349 + y * 20, 16, 16, 4)
    ctx.fill()
  }))

  title(`${number(data.activeDays)} active days`, 70, 544, 'bold 31px system-ui')
  title(`${number(data.longestStreak)}-day longest streak`, 470, 544, 'bold 31px system-ui')
  title(`Jan 1 – ${printDate(data.to)}, ${data.year} UTC · GitHub contribution graph`, 70, 587, '22px system-ui')

  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('PNG unavailable')
  return new File([blob], `devwrapped-${data.login.toLowerCase()}-${data.year}.png`, { type: 'image/png' })
}
