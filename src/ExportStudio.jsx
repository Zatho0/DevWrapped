import React, { useEffect, useState } from 'react'
import { CARD_SIZES, drawCard, THEMES } from './card.js'

export default function ExportStudio({ data, onThemeChange }) {
  const [themeId, setThemeId] = useState('lilac')
  const [format, setFormat] = useState('landscape')
  const [render, setRender] = useState(null)
  const [notice, setNotice] = useState('')
  const key = `${themeId}/${format}`
  const current = render?.key === key ? render : null

  useEffect(() => {
    let active = true
    let url
    drawCard(data, { themeId, format }).then(file => {
      if (!active) return
      url = URL.createObjectURL(file)
      setRender({ key, file, url })
    }).catch(() => {
      if (active) setRender({ key, error: 'This browser couldn’t create the PNG.' })
    })
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [data, themeId, format, key])

  function chooseTheme(id) {
    if (id === themeId) return
    setNotice('')
    setRender(null)
    setThemeId(id)
    onThemeChange(id)
  }

  function chooseFormat(id) {
    if (id === format) return
    setNotice('')
    setRender(null)
    setFormat(id)
  }

  async function shareImage() {
    setNotice('')
    try {
      await navigator.share({ files: [current.file], title: 'DevWrapped 2026' })
    } catch (error) {
      if (error.name !== 'AbortError') setNotice('Sharing failed. Download the PNG to share it.')
    }
  }

  return <section className="export-studio" aria-labelledby="export-heading">
    <div className="studio-options">
      <h3 id="export-heading">Make your share card</h3>
      <fieldset>
        <legend>Theme</legend>
        <div className="studio-choices">
          {Object.entries(THEMES).map(([id, theme]) => <button key={id} type="button"
            className="studio-choice" aria-pressed={id === themeId} onClick={() => chooseTheme(id)}>
            <span className="theme-swatch" style={{ background: theme.accent }} aria-hidden="true" />
            {theme.name}
          </button>)}
        </div>
      </fieldset>
      <fieldset>
        <legend>Format</legend>
        <div className="studio-choices">
          {Object.entries(CARD_SIZES).map(([id, size]) => <button key={id} type="button"
            className="studio-choice" aria-pressed={id === format} onClick={() => chooseFormat(id)}>
            {size.label}
          </button>)}
        </div>
      </fieldset>
      <div className="studio-choices studio-actions">
        {current?.file
          ? <a className="primary" href={current.url} download={current.file.name}>Download PNG</a>
          : <button className="primary" type="button" disabled>Download PNG</button>}
        {current?.file && navigator.canShare?.({ files: [current.file] }) &&
          <button className="secondary" type="button" onClick={shareImage}>Share PNG</button>}
      </div>
      <p className="notice" role="status">{current?.error || notice}</p>
    </div>
    <div className="studio-preview" aria-busy={!current}>
      {current?.url && <img className={format} src={current.url}
        width={CARD_SIZES[format].width} height={CARD_SIZES[format].height}
        alt={`${THEMES[themeId].name} ${format} card for @${data.login}`} />}
    </div>
  </section>
}
