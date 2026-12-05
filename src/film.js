import { heatColor, initials, monthlyActivity, number, printDate, THEMES, weeksFor } from './card.js'

export const FILM_WIDTH = 1080
export const FILM_HEIGHT = 1920
export const FILM_DURATION = 15_000
export const FILM_SCENES = [
  { at: 0, name: 'Intro' },
  { at: 2_500, name: 'Contributions' },
  { at: 5_800, name: 'Streak' },
  { at: 8_900, name: 'Highlight' },
  { at: 12_200, name: 'Final card' },
]

const PALETTES = {
  lilac: { background: '#1e1634', paper: '#fff5e8', accent: '#c4a8ff', line: '#47385b', contrast: '#ffcb9d' },
  midnight: { background: '#111d35', paper: '#f1f3fa', accent: '#a5baff', line: '#334063', contrast: '#a8e7d8' },
  apricot: { background: '#38201d', paper: '#fff4df', accent: '#ffb28c', line: '#694039', contrast: '#f9d879' },
}

const WIDTH = FILM_WIDTH
const HEIGHT = FILM_HEIGHT
const LEFT = 104
const RIGHT = WIDTH - LEFT
const CONTENT = RIGHT - LEFT
const clamp = value => Math.max(0, Math.min(1, value))
const ease = value => 1 - (1 - clamp(value)) ** 3

export function filmSceneAt(ms) {
  return FILM_SCENES.reduce((index, scene, i) => ms >= scene.at ? i : index, 0)
}

export function makeFilm(ctx, data, themeId, { avatar = null, demo = false } = {}) {
  const palette = PALETTES[themeId]
  const { background, paper, accent, line, contrast } = palette
  const { peak, months } = monthlyActivity(data)
  const weeks = weeksFor(data)
  const weekday = data.peakWeekday
  const project = data.featuredProject
  const date = `Jan 1 – ${printDate(data.to)} · UTC`

  function box(x, y, width, height, color) {
    ctx.fillStyle = color
    ctx.fillRect(x, y, width, height)
  }

  function text(value, x, y, size, { color = paper, bold = false, mono = false, max = RIGHT - x } = {}) {
    ctx.fillStyle = color
    ctx.font = `${bold ? '700' : '400'} ${size}px ${mono ? 'monospace' : 'system-ui'}`
    ctx.fillText(value, x, y, max)
  }

  function avatarTile(x, y, size, color = accent) {
    box(x, y, size, size, color)
    if (avatar) {
      const crop = Math.min(avatar.naturalWidth, avatar.naturalHeight)
      ctx.drawImage(avatar, (avatar.naturalWidth - crop) / 2, (avatar.naturalHeight - crop) / 2,
        crop, crop, x, y, size, size)
    } else {
      text(initials(data.login), x + size * .15, y + size * .67, size * .5,
        { color: background, bold: true, max: size * .7 })
    }
  }

  function ruledBackdrop(color = line) {
    for (let x = LEFT; x <= RIGHT; x += 109) box(x, 296, 1, 1285, color)
    for (let y = 296; y <= 1581; y += 128.5) box(LEFT, y, CONTENT, 1, color)
  }

  function rise(progress, draw) {
    const reveal = ease(progress)
    ctx.save()
    ctx.globalAlpha *= reveal
    ctx.translate(0, (1 - reveal) * 55)
    draw()
    ctx.restore()
  }

  function calendar(progress, top, dark = true) {
    const reveal = ease(progress)
    weeks.forEach((week, x) => week.forEach((day, y) => {
      if (!day) return
      const growth = ease((reveal - x / 62) * 8)
      if (growth === 0) return
      const color = dark ? day.count ? heatColor(day.count, THEMES[themeId]) : line
        : day.count ? background : '#ffffff45'
      const size = 13 * growth
      box(LEFT + x * 16.5, top + y * 18, size, size, color)
    }))
  }

  function intro(ms) {
    ruledBackdrop()
    const motion = ease(ms / 1500)
    for (let index = 0; index < 19; index += 1) {
      const x = RIGHT - 35 - index * 36
      const top = 315 + index * 25
      const length = (210 + index * 19) * motion
      box(x, top, 12, length, index % 4 === 0 ? accent : line)
    }
    rise(ms / 410, () => {
      avatarTile(LEFT, 414, 174)
      text(`@${data.login}`, LEFT, 677, 48, { mono: true, color: accent })
    })
    rise((ms - 180) / 590, () => {
      text('Your year', LEFT - 8, 966, 198, { bold: true })
      text('in code.', LEFT - 8, 1158, 198, { bold: true })
      text('A GitHub year in review', LEFT, 1345, 47)
    })
  }

  function contributions(ms) {
    box(0, 0, WIDTH, HEIGHT, accent)
    ruledBackdrop('#30204124')
    rise(ms / 410, () => {
      text('The year you showed up', LEFT, 527, 63, { color: background, bold: true })
      text(number(Math.round(data.total * ease(ms / 1100))), LEFT - 10, 879, 271,
        { color: background, bold: true })
      text('contributions', LEFT, 980, 76, { color: background, bold: true })
    })
    calendar((ms - 280) / 1150, 1214, false)
    text(date, LEFT, 1458, 34, { color: background, mono: true })
  }

  function streak(ms) {
    ruledBackdrop()
    rise(ms / 450, () => {
      text('Longest streak', LEFT, 527, 59, { bold: true })
      text(number(Math.round(data.longestStreak * ease(ms / 830))), LEFT - 9, 936, 340,
        { bold: true, color: contrast })
      text('days in a row', LEFT, 1040, 76, { bold: true })
    })
    const ticks = Math.min(data.longestStreak, 24)
    const revealed = Math.ceil(ticks * ease((ms - 90) / 1050))
    for (let index = 0; index < 24; index += 1) {
      box(LEFT + index * 36.5, 1185, 24, 76, index < revealed ? contrast : line)
    }
    const label = weekday ? `${weekday.name} was your most active weekday` : `${number(data.activeDays)} active days`
    text(label, LEFT, 1447, 42, { color: paper })
  }

  function highlight(ms) {
    box(0, 0, WIDTH, HEIGHT, contrast)
    ruledBackdrop('#3b282224')
    const [owner, name] = project ? project.name.split('/') : []
    rise(ms / 460, () => {
      text(project ? 'Most active public repo' : peak ? 'Your busiest month' : '2026 so far', LEFT, 495, 52,
        { color: background, bold: true })
      if (owner) text(owner + '/', LEFT, 648, 46, { color: background, mono: true })
      text(name ?? peak?.name ?? 'Your year', LEFT - 4, 831, 139, { color: background, bold: true })
      const caption = project ? `${number(project.commits)} ${project.commits === 1 ? 'commit' : 'commits'} this year`
        : peak ? `${number(peak.count)} contributions` : 'No visible contributions yet'
      text(caption, LEFT, 928, 59, { color: background })
    })
    if (!peak) return
    months.forEach((month, i) => {
      const step = CONTENT / months.length
      const x = LEFT + i * step
      const height = 265 * month.count / peak.count * ease((ms - 210 - i * 36) / 700)
      box(x, 1480 - height, Math.max(6, step - 11), Math.max(height, 4), month === peak ? background : '#3b282255')
      if (i % 3 === 0) text(month.name.slice(0, 3), x, 1531, 29, { color: background, mono: true, max: step })
    })
  }

  function finalCard(ms) {
    ruledBackdrop()
    rise(ms / 520, () => {
      box(LEFT, 367, CONTENT, 1112, paper)
      box(LEFT, 367, CONTENT, 16, accent)
      avatarTile(LEFT + 51, 451, 115)
      text(`@${data.login}`, LEFT + 191, 528, 53, { color: background, bold: true })
      text('2026 in code', LEFT + 45, 734, 104, { color: background, bold: true, max: CONTENT - 90 })
      text(number(data.total), LEFT + 42, 992, 193, { color: background, bold: true, max: CONTENT - 90 })
      text('contributions', LEFT + 51, 1070, 56, { color: background })
      box(LEFT + 51, 1164, CONTENT - 102, 3, line)
      text(`${number(data.longestStreak)}-day streak`, LEFT + 51, 1293, 47, { color: background, bold: true })
      text(`${number(data.activeDays)} active days`, LEFT + 51, 1376, 43, { color: background })
    })
  }

  const drawScenes = [intro, contributions, streak, highlight, finalCard]
  return function paint(time) {
    const ms = Math.max(0, Math.min(FILM_DURATION, time))
    const index = filmSceneAt(ms)
    const scene = FILM_SCENES[index]
    const local = ms - scene.at
    const next = FILM_SCENES[index + 1]?.at
    const chrome = index === 1 || index === 3 ? background : paper
    box(0, 0, WIDTH, HEIGHT, background)
    drawScenes[index](local)
    text('DevWrapped', LEFT, 150, 43, { color: chrome, bold: true })
    text(String(data.year), RIGHT - 125, 150, 38, { color: chrome, mono: true })
    box(LEFT, 197, CONTENT, 2, chrome)
    box(LEFT, 1710, CONTENT, 2, chrome)
    text(demo ? 'Demo profile · example data' : 'GitHub contribution graph', LEFT, 1771, 35, { color: chrome })
    const gap = 9
    const step = (CONTENT + gap) / FILM_SCENES.length
    FILM_SCENES.forEach(({ at }, i) => {
      const end = FILM_SCENES[i + 1]?.at ?? FILM_DURATION
      const width = step - gap
      const x = LEFT + i * step
      ctx.save()
      ctx.globalAlpha = .23
      box(x, 1815, width, 6, chrome)
      ctx.restore()
      box(x, 1815, width * clamp((ms - at) / (end - at)), 6, chrome)
    })
    if (next && next - ms < 230) {
      const travel = ease(1 - (next - ms) / 230)
      box(0, HEIGHT * (1 - travel), WIDTH, HEIGHT * travel, index % 2 ? accent : contrast)
    } else if (index && local < 192) {
      const travel = ease(local / 192)
      box(0, 0, WIDTH, HEIGHT * (1 - travel), (index - 1) % 2 ? accent : contrast)
    }
  }
}
