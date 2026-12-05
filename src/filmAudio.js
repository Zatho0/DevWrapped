import { FILM_DURATION, FILM_SCENES } from './film.js'

const RATE = 24_000
const TAU = Math.PI * 2
const note = midi => 440 * 2 ** ((midi - 69) / 12)

// Original synth score, aligned to the chapter cuts.
export function scoreWave() {
  const duration = FILM_DURATION / 1000
  const samples = new Float32Array(duration * RATE)
  let noiseState = 9173
  const noise = () => {
    noiseState = (Math.imul(noiseState, 1664525) + 1013904223) >>> 0
    return noiseState / 2147483648 - 1
  }
  function layer(start, length, sample) {
    const from = Math.round(start * RATE)
    const end = Math.min(samples.length, from + Math.round(length * RATE))
    for (let i = from; i < end; i += 1) samples[i] += sample((i - from) / RATE)
  }
  function bell(start, midi, level) {
    const freq = note(midi)
    layer(start, 0.68, t => {
      const envelope = Math.min(t / .008, 1) * Math.exp(-7 * t)
      return level * envelope * (Math.sin(TAU * freq * t) + .21 * Math.sin(TAU * freq * 2.006 * t))
    })
  }
  const roots = [48, 44, 51, 46, 48, 44, 51]
  const colors = [[0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 4, 7]]
  roots.forEach((root, index) => {
    const start = index * 2.4
    for (const interval of colors[index % colors.length]) {
      const freq = note(root + 12 + interval)
      layer(start, 2.55, t => {
        const envelope = Math.min(t / .2, 1) * Math.min((2.55 - t) / .31, 1)
        const tone = Math.sin(TAU * freq * t) + .16 * Math.sin(TAU * freq * 2 * t)
        return .035 * envelope * tone
      })
    }
    for (let step = 0; step < 4; step += 1) {
      const t0 = start + step * .6
      const freq = note(root - 12)
      layer(t0, .35, t => .12 * Math.min(t / .012, 1) * Math.exp(-8 * t) * Math.sin(TAU * freq * t))
      layer(t0, .22, t => .2 * Math.exp(-19 * t) *
        Math.sin(TAU * (45 * t + 38 * (1 - Math.exp(-30 * t)) / 30)))
      layer(t0 + .3, .075, t => .035 * Math.exp(-67 * t) * noise())
    }
    bell(start + .3, root + 19, .07)
    bell(start + .9, root + 24, .085)
    bell(start + 1.8, root + 27, .055)
  })
  FILM_SCENES.slice(1).forEach(({ at }) => {
    const time = at / 1000
    layer(time - .18, .18, t => .045 * (t / .18) ** 2 * noise())
    bell(time, 84, .06)
  })

  const bytes = new ArrayBuffer(44 + samples.length * 2)
  const wave = new DataView(bytes)
  function ascii(offset, value) {
    for (let i = 0; i < value.length; i += 1) wave.setUint8(offset + i, value.charCodeAt(i))
  }
  ascii(0, 'RIFF')
  wave.setUint32(4, bytes.byteLength - 8, true)
  ascii(8, 'WAVEfmt ')
  wave.setUint32(16, 16, true)
  wave.setUint16(20, 1, true)
  wave.setUint16(22, 1, true)
  wave.setUint32(24, RATE, true)
  wave.setUint32(28, RATE * 2, true)
  wave.setUint16(32, 2, true)
  wave.setUint16(34, 16, true)
  ascii(36, 'data')
  wave.setUint32(40, samples.length * 2, true)
  samples.forEach((value, i) => {
    const time = i / RATE
    const level = Math.min(time / .1, 1, (duration - time) / .52)
    wave.setInt16(44 + i * 2, Math.tanh(value * 1.55) * level * 32767, true)
  })
  return bytes
}
