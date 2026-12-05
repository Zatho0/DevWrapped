import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { loginFromProfileInput, PROJECT_REPO_LIMIT, YEAR } from '../shared/recap.mjs'
import { heatColor, initials, monthlyActivity, number, printDate, shareUrl, weeksFor } from './card.js'
import ExportStudio from './ExportStudio.jsx'
import VideoPreview from './VideoPreview.jsx'
import './styles.css'

const LIMITATIONS = `GitHub’s contribution graph follows its own counting rules. It can include anonymous private counts when someone makes them visible on their profile. Recent activity can take time to appear. The recap uses UTC dates and only covers 2026 through the snapshot date. The featured project is the public repository with the most commits among up to ${PROJECT_REPO_LIMIT} repositories returned by GitHub.`
const LOAD_ERROR = 'We couldn’t load your recap. Try again shortly.'
const ART = Array.from({ length: 154 }, (_, i) => {
  const x = i % 14
  const y = Math.floor(i / 14)
  const distance = Math.hypot((x - 6.1) * 0.88, (y - 5) * 1.03)
  const wave = Math.sin(distance * 1.68 + x * 0.18)
  return distance > 7 ? 0 : Math.max(0, Math.min(5, Math.floor(2.8 + wave * 2.3 - distance * 0.19)))
})

function Wordmark() {
  return <a className="brand inline-flex items-center gap-2.5" href="/">
    <img alt="" src="/icon.svg" width="30" height="30" /> DevWrapped
  </a>
}

function Cover() {
  return <div className="cover" aria-hidden="true">
    <div className="cover-grid">
      {ART.map((level, index) => <i key={index} data-level={level} />)}
    </div>
    <div className="cover-footer"><span>DevWrapped</span><strong>2026</strong></div>
  </div>
}

function Heatmap({ data }) {
  const weeks = weeksFor(data)
  return <div className="heatmap-scroll" tabIndex={0} role="group" aria-label="Daily contribution calendar, scroll horizontally to explore">
    <div className="heatmap">
      {weeks.map((week, index) => <div className="heat-week" key={index}>
        {week.map((day, weekday) => <i className="heat-day" key={weekday}
          style={{ backgroundColor: day && heatColor(day.count) }}
          title={day ? `${printDate(day.date)}: ${number(day.count)}` : undefined} />)}
      </div>)}
    </div>
  </div>
}

function Recap({ data }) {
  const [chapter, setChapter] = useState(0)
  const [notice, setNotice] = useState('')
  const [themeId, setThemeId] = useState('lilac')
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [showLink, setShowLink] = useState(false)
  const heading = useRef(null)
  const copyField = useRef(null)
  const url = shareUrl(data.login)
  const { peak } = monthlyActivity(data)
  const { featuredProject, peakWeekday } = data

  useEffect(() => { heading.current?.focus() }, [chapter])

  useEffect(() => {
    if (showLink) {
      copyField.current?.focus()
      copyField.current?.select()
    }
  }, [showLink])

  async function copyLink() {
    setNotice('')
    setShowLink(false)
    try {
      await navigator.clipboard.writeText(url)
      setNotice('Recap link copied.')
    } catch {
      setShowLink(true)
      setNotice('Select and copy the recap link below.')
    }
  }

  return <section className="recap" aria-label={`GitHub recap for ${data.login}`}>
    <div className="recap-bar flex flex-wrap items-center justify-between gap-2">
      <a className="recap-profile" href={`https://github.com/${data.login}`} target="_blank" rel="noreferrer">
        <span className="recap-avatar" aria-hidden="true">
          {data.avatarUrl && !avatarFailed
            ? <img src={data.avatarUrl} alt="" width="42" height="42" crossOrigin="anonymous" onError={() => setAvatarFailed(true)} />
            : initials(data.login)}
        </span>
        <span>@{data.login}</span>
      </a>
      <span>Jan 1 – {printDate(data.to)} · UTC</span>
    </div>
    <div className="chapter" key={chapter}>
      {chapter === 0 && <>
        <h2 tabIndex={-1} ref={heading}>Your year in code</h2>
        <p className="big-number">{number(data.total)}</p>
        <p className="metric-name">contributions in your GitHub graph</p>
        {featuredProject && <div className="featured-project">
          <div><p>Most active public repo</p><strong>{featuredProject.name}</strong></div>
          <span>{number(featuredProject.commits)} {featuredProject.commits === 1 ? 'commit' : 'commits'} this year</span>
        </div>}
        <Heatmap data={data} />
        {data.total === 0 && <p className="chapter-note">No contributions are visible for this period.</p>}
      </>}
      {chapter === 1 && <>
        <h2 tabIndex={-1} ref={heading}>Your coding rhythm</h2>
        <dl className={peakWeekday ? 'metric-grid rhythm-grid' : 'metric-grid'}>
          <div><dt>Active days</dt><dd>{number(data.activeDays)}</dd></div>
          <div><dt>Longest streak</dt><dd>{number(data.longestStreak)} <small>days</small></dd></div>
          <div><dt>Busiest day</dt><dd>{data.peakDay ? printDate(data.peakDay.date) : '—'}</dd>
            {data.peakDay && <p>{number(data.peakDay.count)} contributions</p>}</div>
          <div><dt>Busiest month</dt><dd>{peak?.name ?? '—'}</dd>
            {peak && <p>{number(peak.count)} contributions</p>}</div>
          {peakWeekday && <div><dt>Most active weekday</dt><dd>{peakWeekday.name}</dd>
            <p>{number(peakWeekday.count)} contributions</p></div>}
        </dl>
      </>}
      {chapter === 2 && <>
        <h2 tabIndex={-1} ref={heading}>What you shipped</h2>
        <dl className="metric-grid">
          {Object.entries({ commits: 'Commits', pullRequests: 'Pull requests', issues: 'Issues', reviews: 'PR reviews' })
            .map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{number(data.breakdown[key])}</dd></div>)}
        </dl>
        <p className="chapter-note">These GitHub categories may not add up to the calendar total.</p>
      </>}
    </div>
    <nav className="recap-nav flex flex-wrap items-center gap-2" aria-label="Recap chapters">
      {['Overview', 'Rhythm', 'Breakdown'].map((title, index) =>
        <button key={title} type="button" aria-current={index === chapter ? 'step' : undefined}
          onClick={() => setChapter(index)}>{title}</button>)}
      {chapter < 2 && <button className="next" type="button" onClick={() => setChapter(chapter + 1)}>Next →</button>}
    </nav>
    <ExportStudio data={data} onThemeChange={setThemeId} />
    <div className="share-row flex flex-wrap items-center gap-3">
      <button className="secondary" type="button" onClick={copyLink}>Copy recap link</button>
      <a target="_blank" rel="noreferrer" href={`https://twitter.com/intent/tweet?${new URLSearchParams({ text: `@${data.login}’s year in code · DevWrapped 2026`, url })}`}>X</a>
      <a target="_blank" rel="noreferrer" href={`https://www.linkedin.com/sharing/share-offsite/?${new URLSearchParams({ url })}`}>LinkedIn</a>
    </div>
    <p className="notice" role="status">{notice}</p>
    {showLink && <input className="copy-field" ref={copyField} aria-label="Recap link" value={url} readOnly />}
    <VideoPreview data={data} themeId={themeId} />
  </section>
}

function App() {
  const initialQuery = new URLSearchParams(window.location.search).get('user') ?? ''
  const [login, setLogin] = useState(initialQuery)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [invalidInput, setInvalidInput] = useState(false)
  const [loading, setLoading] = useState(false)
  const request = useRef(null)
  const dataDetails = useRef(null)

  async function load(value) {
    request.current?.abort()
    const user = loginFromProfileInput(value)
    setResult(null)
    setError('')
    setInvalidInput(!user)
    if (!user) {
      setLoading(false)
      setError('Enter a GitHub username or a link to a GitHub profile.')
      return
    }

    const controller = new AbortController()
    request.current = controller
    setLoading(true)
    try {
      const response = await fetch(`/api/recap?user=${encodeURIComponent(user)}`, { signal: controller.signal })
      if (!response.ok) {
        const payload = await response.json().catch(() => null)
        const message = response.status === 429
          ? 'Too many requests. Try again in a little while.'
          : LOAD_ERROR
        setError(payload?.error ?? message)
        setInvalidInput(response.status === 400 || response.status === 404)
        return
      }
      const data = await response.json()
      setLogin(data.login)
      setResult(data)
      window.history.replaceState(null, '', shareUrl(data.login))
    } catch {
      if (!controller.signal.aborted) setError(LOAD_ERROR)
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }

  useEffect(() => {
    if (initialQuery) void load(initialQuery)
    return () => request.current?.abort()
  }, [])

  return <div className="shell">
    <header className="site-header flex justify-between items-center gap-4">
      <Wordmark />
      <a className="data-link" href="#about-data" onClick={() => { dataDetails.current.open = true }}>About the data</a>
    </header>
    <main>
      <section className="hero">
        <div className="intro">
          <div className="edition">{YEAR} year to date</div>
          <h1>Your year<br />in code.</h1>
          <p>Turn your GitHub contribution graph into a recap you can keep or share.</p>
          <form onSubmit={event => { event.preventDefault(); void load(login) }}>
            <label htmlFor="username">GitHub username or profile link</label>
            <div className="lookup">
              <div className="input-wrap"><span aria-hidden="true">@</span>
                <input id="username" value={login} disabled={loading} onChange={event => {
                  setLogin(event.target.value)
                  setError('')
                  setInvalidInput(false)
                }}
                  placeholder="your-username" autoCapitalize="none" spellCheck={false} autoComplete="off"
                  aria-invalid={invalidInput} aria-describedby="lookup-message" required />
              </div>
              <button className="primary" type="submit" disabled={loading}>
                {loading ? 'Loading…' : 'Get my recap'}
              </button>
            </div>
            <p id="lookup-message" className="lookup-message" role="status">{error || (loading ? 'Reading the GitHub contribution graph…' : 'Public profile data · No sign-in required')}</p>
          </form>
        </div>
        <Cover />
      </section>
      {result && <Recap key={result.login + result.to} data={result} />}
    </main>
    <footer id="about-data">
      <details ref={dataDetails}>
        <summary>About the data</summary>
        <p>{LIMITATIONS} <a href="https://docs.github.com/en/account-and-profile/how-tos/contribution-settings/viewing-contributions-on-your-profile" target="_blank" rel="noreferrer">How GitHub counts contributions</a></p>
        <p>Your lookup sends the GitHub username to the server. A shared recap link includes that username and loads the latest cached snapshot. PNGs are made in your browser.</p>
      </details>
    </footer>
  </div>
}

createRoot(document.getElementById('root')).render(<App />)
