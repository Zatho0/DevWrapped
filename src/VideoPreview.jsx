import React, { useEffect, useState } from 'react'
import { monthlyActivity, number, printDate, THEMES } from './card.js'

const SCENE_MS = 5_000
const DURATION = 3 * SCENE_MS
const FORM_NAME = 'video-interest'

function VideoInterest() {
  const [status, setStatus] = useState('')
  const [pending, setPending] = useState(false)
  const [signedUp, setSignedUp] = useState(false)
  const enabled = document.querySelector(`#video-interest-schema input[name="form-name"][value="${FORM_NAME}"]`)

  async function signUp(event) {
    event.preventDefault()
    const form = event.currentTarget
    const body = new URLSearchParams(new FormData(form))
    body.set('email', body.get('email').trim())
    setStatus('')
    setPending(true)
    try {
      const response = await fetch('/', { method: 'POST', body })
      if (!response.ok) throw new Error('Signup failed')
      setSignedUp(true)
      setStatus('You’re on the list.')
    } catch {
      setStatus('Your signup didn’t go through. Please try again.')
    } finally {
      setPending(false)
    }
  }

  return <div className="video-interest">
    <h4>Want the MP4 export?</h4>
    <p>Planned price: €4.99 once. The preview is free.</p>
    {enabled ? <>
      {!signedUp && <form onSubmit={signUp}>
        <input type="hidden" name="form-name" value={FORM_NAME} />
        <div hidden><label>Leave blank <input name="bot-field" tabIndex={-1} autoComplete="off" /></label></div>
        <label htmlFor="interest-email">Email address</label>
        <div className="interest-input">
          <input id="interest-email" type="email" name="email" autoComplete="email" required maxLength={254} />
          <button className="primary" type="submit" disabled={pending}>{pending ? 'Signing up…' : 'Notify me'}</button>
        </div>
        <p className="notice">By signing up, you’re asking for one email about the MP4 launch. Your email stays with the DevWrapped team in Netlify Forms.</p>
      </form>}
      <p className="notice" role="status">{status}</p>
    </> : <p className="notice">Email sign-ups will open soon.</p>}
  </div>
}

export default function VideoPreview({ data, themeId }) {
  const [position, setPosition] = useState(0)
  const [playing, setPlaying] = useState(false)
  const finished = position >= DURATION
  const scene = Math.min(2, Math.floor(position / SCENE_MS))
  const { months, peak } = monthlyActivity(data)
  const theme = THEMES[themeId]

  useEffect(() => {
    if (!playing) return
    let last = performance.now()
    const clock = window.setInterval(() => {
      const now = performance.now()
      const elapsed = now - last
      last = now
      setPosition(current => Math.min(DURATION, current + elapsed))
    }, 100)
    return () => window.clearInterval(clock)
  }, [playing])

  useEffect(() => {
    if (finished) setPlaying(false)
  }, [finished])

  function toggle() {
    if (finished) setPosition(0)
    setPlaying(finished || !playing)
  }

  return <section className="video-preview" aria-labelledby="video-heading">
    <div className="video-stage" style={{ '--video-paper': theme.paper, '--video-ink': theme.ink, '--video-accent': theme.accent }}>
      <div className="video-stage-top"><span>DevWrapped</span><span>{data.year}</span></div>
      <div className="video-frame" key={scene}>
        <p className="video-login">@{data.login}</p>
        {scene === 0 && <>
          <strong>{number(data.total)}</strong>
          <p>contributions</p>
          <div className="video-bars" aria-hidden="true">
            {months.map(month => <i key={month.name}
              style={{ height: `${month.count ? 12 + month.count / peak.count * 88 : 4}%` }} />)}
          </div>
        </>}
        {scene === 1 && <>
          <strong>{number(data.longestStreak)}</strong>
          <p>days in your longest streak</p>
          <small>{number(data.activeDays)} active days total</small>
        </>}
        {scene === 2 && (peak ? <>
          <strong className="video-month">{peak.name}</strong>
          <p>your busiest month</p>
          <small>{number(peak.count)} contributions</small>
        </> : <>
          <strong>2026</strong>
          <p>No visible activity yet</p>
        </>)}
      </div>
      <p className="video-stage-date">Jan 1 – {printDate(data.to)} · UTC</p>
    </div>
    <div className="video-options">
      <h3 id="video-heading">Preview your year in motion</h3>
      <p>15 seconds · Vertical 9:16</p>
      <div className="video-controls">
        <button className="secondary" type="button" onClick={toggle}>
          {finished ? 'Replay' : playing ? 'Pause' : position > 0 ? 'Resume' : 'Play preview'}
        </button>
        <progress value={position} max={DURATION} aria-label="Video preview progress" />
      </div>
      <VideoInterest />
    </div>
  </section>
}
