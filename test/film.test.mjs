import test from 'node:test'
import assert from 'node:assert/strict'
import { scoreWave } from '../src/filmAudio.js'
import { FILM_DURATION, FILM_SCENES, filmSceneAt, makeFilm } from '../src/film.js'

const demo = {
  login: 'example',
  year: 2026,
  from: '2026-01-01T00:00:00.000Z',
  to: '2026-02-01T18:00:00.000Z',
  days: [{ date: '2026-02-01', count: 133 }],
  total: 133,
  longestStreak: 1,
  activeDays: 1,
  peakWeekday: { name: 'Sunday', count: 133 },
  featuredProject: { name: 'org/orbit-notes', commits: 12 },
}

function frameText(data, time, themeId = 'lilac') {
  const labels = []
  const ctx = {
    globalAlpha: 1,
    save() {},
    restore() {},
    translate() {},
    fillRect(...corners) { assert.ok(corners.every(Number.isFinite)) },
    fillText(label) { labels.push(label) },
  }
  makeFilm(ctx, data, themeId)(time)
  return labels
}

test('the 15-second film has five chapter cuts and displays the actual recap metrics', () => {
  FILM_SCENES.forEach(({ at }, i) => assert.equal(filmSceneAt(at), i))
  assert.equal(filmSceneAt(FILM_DURATION), 4)
  assert.ok(frameText(demo, 4_500).includes('133'))
  assert.ok(frameText(demo, 8_100).includes('Sunday was your most active weekday'))
  assert.ok(frameText(demo, 10_400).includes('orbit-notes'))
  assert.ok(frameText(demo, 10_400).includes('12 commits this year'))
  assert.ok(frameText(demo, 14_500).includes('1-day streak'))
})

test('the highlight shows the real busiest month or an empty state without a public repo', () => {
  const data = { ...demo, featuredProject: null }
  assert.ok(frameText(data, 10_400, 'midnight').includes('February'))
  const empty = { ...data, days: [], total: 0, longestStreak: 0, activeDays: 0, peakWeekday: null }
  const labels = frameText(empty, 10_400, 'apricot')
  assert.ok(labels.includes('No visible contributions yet'))
  assert.ok(!labels.includes('orbit-notes'))
})

test('the original score contains 15 seconds of non-silent PCM audio', () => {
  const buffer = scoreWave()
  const header = new DataView(buffer)
  assert.equal(header.getUint32(0, false), 0x52494646)
  const seconds = header.getUint32(40, true) / header.getUint32(28, true)
  assert.equal(seconds * 1000, FILM_DURATION)
  assert.ok(new Int16Array(buffer, 44).some(sample => Math.abs(sample) > 400))
})
