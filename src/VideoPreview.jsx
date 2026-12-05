import React, { useEffect, useRef, useState } from 'react'
import { loadAvatar } from './card.js'
import { FILM_DURATION, FILM_HEIGHT, FILM_SCENES, FILM_WIDTH, filmSceneAt, makeFilm } from './film.js'
import { scoreWave } from './filmAudio.js'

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
  const [sound, setSound] = useState(false)
  const [audioError, setAudioError] = useState('')
  const [avatar, setAvatar] = useState(null)
  const canvas = useRef(null)
  const audio = useRef(null)
  const audioUrl = useRef(null)
  const clock = useRef(0)
  const painter = useRef(null)
  const finished = position >= FILM_DURATION
  const scene = filmSceneAt(position)

  useEffect(() => {
    let active = true
    Promise.resolve(loadAvatar(data.avatarUrl)).then(image => {
      if (active) setAvatar(image)
    })
    return () => { active = false }
  }, [data.avatarUrl])

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d', { alpha: false })
    if (!ctx) return
    painter.current = makeFilm(ctx, data, themeId, { avatar })
    painter.current(clock.current || 1_100)
  }, [avatar, data, themeId])

  useEffect(() => {
    if (!playing) return
    const start = performance.now() - clock.current
    let frame
    let lastProgress = -Infinity
    const tick = now => {
      const current = Math.min(FILM_DURATION, now - start)
      clock.current = current
      painter.current?.(current)
      if (current - lastProgress >= 90 || current === FILM_DURATION) {
        lastProgress = current
        setPosition(current)
      }
      if (current === FILM_DURATION) {
        audio.current?.pause()
        setPlaying(false)
      } else {
        frame = requestAnimationFrame(tick)
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing])

  useEffect(() => () => {
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current)
  }, [])

  function startAudio(ms) {
    const element = audio.current
    if (!audioUrl.current) {
      audioUrl.current = URL.createObjectURL(new Blob([scoreWave()], { type: 'audio/wav' }))
      element.src = audioUrl.current
    }
    element.currentTime = ms / 1000
    element.play().catch(() => {
      setSound(false)
      setAudioError('Sound is unavailable in this browser.')
    })
  }

  function togglePlayback() {
    if (playing) {
      audio.current.pause()
      setPlaying(false)
      setPosition(clock.current)
      return
    }
    if (finished) {
      clock.current = 0
      setPosition(0)
    }
    if (sound) startAudio(clock.current)
    setPlaying(true)
  }

  function toggleSound() {
    setAudioError('')
    if (sound) audio.current.pause()
    else if (playing) startAudio(clock.current)
    setSound(!sound)
  }

  function seek(index) {
    const ms = index ? FILM_SCENES[index].at + 575 : 1_100
    audio.current.pause()
    clock.current = ms
    setPlaying(false)
    setPosition(ms)
    painter.current?.(ms)
  }

  return <section className="video-preview" aria-labelledby="video-heading">
    <div className="video-stage">
      <canvas ref={canvas} width={FILM_WIDTH} height={FILM_HEIGHT}
        aria-label={`Animated video preview for @${data.login}. All featured stats are also available in the recap.`} />
      <audio ref={audio} preload="none" />
    </div>
    <div className="video-options">
      <h3 id="video-heading">Your year in motion</h3>
      <p>15 seconds · Vertical 9:16 · 1080p</p>
      <div className="video-controls">
        <button className="primary" type="button" onClick={togglePlayback}>
          {finished ? 'Replay' : playing ? 'Pause' : position > 0 ? 'Resume' : 'Play preview'}
        </button>
        <button className="secondary" type="button" onClick={toggleSound} aria-pressed={sound}>Sound</button>
      </div>
      <progress className="video-progress" value={position} max={FILM_DURATION} aria-label="Video preview progress" />
      <div className="video-scenes" aria-label="Jump to a video chapter">
        {FILM_SCENES.map(({ name }, index) => <button key={name} type="button"
          className="studio-choice" aria-pressed={index === scene} onClick={() => seek(index)}>{name}</button>)}
      </div>
      {audioError && <p className="notice" role="status">{audioError}</p>}
      <VideoInterest />
    </div>
  </section>
}
