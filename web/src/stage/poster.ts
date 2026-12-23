import type { Journey } from '../concert.ts'
import { ODE } from '../score/score.ts'
import { BRONZE, FELT, HALL, VELVET } from './colours.ts'
import { SIGN, TUNE, tempoWord } from './notation.ts'

export interface Words { title: string; line: string; lasted: string; tempo: string; held: string; called: string; music: string }

const W = 1080
const H = 1350
const ROWS = 6
const PER_ROW = ODE.beats / ROWS

/**
 * The same score, as this person played it. Notes are as far apart as they
 * sounded, lines are as thick as they were loud, and each hold has its sign.
 * Nobody else has this one.
 */
export function poster(journey: Journey, words: Words, sections: Record<string, string>): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const g = canvas.getContext('2d')!
  g.fillStyle = HALL
  g.fillRect(0, 0, W, H)
  g.fillStyle = VELVET
  g.beginPath()
  g.moveTo(0, H - 176)
  g.quadraticCurveTo(W / 2, H - 232, W, H - 176)
  g.lineTo(W, H)
  g.lineTo(0, H)
  g.fill()

  g.fillStyle = FELT
  g.font = '700 74px "Old Standard TT"'
  g.fillText(words.title, 72, 128)
  g.font = 'italic 34px "Old Standard TT"'
  g.fillText(words.line, 74, 182)

  const { moments } = journey
  const time = timing(journey)
  const total = Math.max(1, time(ODE.beats) - time(0))
  const level = (beat: number) => {
    const m = moments[Math.max(0, Math.min(moments.length - 1, Math.floor(beat)))]
    const n = moments[Math.max(0, Math.min(moments.length - 1, Math.floor(beat) + 1))]
    const part = beat - Math.floor(beat)
    return (m?.level ?? 0.4) * (1 - part) + (n?.level ?? 0.4) * part
  }
  const gap = 14.5
  const left = 72
  const right = W - 72
  for (let row = 0; row < ROWS; row++) {
    const first = row * PER_ROW
    const from = time(first)
    const span = Math.max(0.001, time(first + PER_ROW) - from)
    const x = (beat: number) => left + 118 + ((time(beat) - from) / span) * (right - left - 128)
    const middle = 274 + row * 148
    const bend = (at: number, line: number) => {
      const beat = first + ((at - left - 118) / (right - left - 128)) * PER_ROW
      const loud = level(Math.max(first, Math.min(first + PER_ROW, beat)))
      return middle + (2 - line) * gap * (0.72 + loud * 0.62) - (loud - 0.45) * 20
    }
    for (let line = 0; line < 5; line++) {
      for (let at = left; at < right; at += 6) {
        const beat = first + ((at - left - 118) / (right - left - 128)) * PER_ROW
        g.strokeStyle = FELT
        g.lineWidth = 0.9 + level(Math.max(first, Math.min(first + PER_ROW - 1, beat))) * 3.4
        g.beginPath()
        g.moveTo(at, bend(at, line))
        g.lineTo(at + 6.6, bend(at + 6.6, line))
        g.stroke()
      }
    }
    const sign = (text: string, at: number, y: number, size: number, colour = FELT) => {
      g.font = `${size}px Bravura`
      g.fillStyle = colour
      g.fillText(text, at, y)
    }
    const at = (place: number, where: number) => bend(where, Math.max(-1.5, place / 2))
    sign(SIGN.clef, left + 4, at(2, left + 20), gap * 4)
    sign(SIGN.sharp, left + 52, at(8, left + 56), gap * 4)
    sign(SIGN.sharp, left + 68, at(5, left + 72), gap * 4)
    g.strokeStyle = FELT
    for (let bar = first + 4; bar <= first + PER_ROW; bar += 4) {
      const where = bar === first + PER_ROW ? right - 1 : x(bar) - gap * 0.9
      g.lineWidth = 1.6
      g.beginPath()
      g.moveTo(where, bend(where, 0))
      g.lineTo(where, bend(where, 4))
      g.stroke()
    }
    for (const note of TUNE) {
      if (note.at < first || note.at >= first + PER_ROW) continue
      const where = x(note.at)
      const y = at(note.place, where)
      sign(note.length >= 2 ? SIGN.half : SIGN.black, where, y, gap * 4)
      g.strokeStyle = FELT
      g.lineWidth = 1.7
      g.beginPath()
      g.moveTo(where + gap * 1.1, y - 2)
      g.lineTo(where + gap * 1.1, y - gap * 3.1)
      g.stroke()
    }
    for (const held of journey.holds) {
      if (held.beat < first || held.beat >= first + PER_ROW) continue
      const where = x(held.beat)
      g.textAlign = 'center'
      sign(SIGN.fermata, where + 8, bend(where, 4) - 34, gap * (4.4 + Math.min(3, held.seconds * 0.5)), BRONZE)
      g.textAlign = 'left'
    }
    for (const call of journey.calls) {
      if (call.beat < first || call.beat >= first + PER_ROW) continue
      g.font = 'italic 21px "Old Standard TT"'
      g.fillStyle = BRONZE
      g.fillText(sections[ODE.sections[call.section]!.id] ?? '', x(call.beat), bend(x(call.beat), 0) + 40)
    }
  }

  const speeds = beatsPerMinute(moments)
  const facts: [string, string][] = [
    [words.lasted, `${Math.floor(total / 60)}:${String(Math.round(total % 60)).padStart(2, '0')}`],
    [words.tempo, speeds.length ? `${tempoWord(middle(speeds))}, ${Math.round(quantile(speeds, 0.1))}–${Math.round(quantile(speeds, 0.9))}` : '–'],
    [words.held, String(journey.holds.length)],
    [words.called, String(journey.calls.length)],
  ]
  facts.forEach(([name, value], i) => {
    const at = [72, 268, 700, 880][i]!
    g.fillStyle = FELT
    g.font = '500 25px "Alegreya Sans"'
    g.fillText(name, at, H - 112)
    g.font = '700 42px "Old Standard TT"'
    g.fillText(value, at, H - 64)
  })
  g.font = 'italic 22px "Old Standard TT"'
  g.fillText(words.music, 72, H - 22)
  return canvas
}

/** When each beat sounded, also between beats and past the ends. A hold makes its beat long. */
function timing(journey: Journey): (beat: number) => number {
  const { moments } = journey
  if (moments.length < 2) return (beat) => beat * 0.6
  const usual = 60 / middle(beatsPerMinute(moments))
  return (beat) => {
    const first = moments[0]!
    const last = moments.at(-1)!
    if (beat <= first.beat) return first.time - (first.beat - beat) * usual
    if (beat >= last.beat) return last.time + (beat - last.beat) * usual
    const i = moments.findIndex((m) => m.beat > beat)
    const [a, b] = [moments[i - 1]!, moments[i]!]
    return a.time + ((beat - a.beat) / (b.beat - a.beat)) * (b.time - a.time)
  }
}

export function beatsPerMinute(moments: Journey['moments']): number[] {
  return moments.slice(1).map((m, i) => 60 / (m.time - moments[i]!.time)).filter((v) => v > 25 && v < 240)
}

const quantile = (values: number[], q: number) => [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) * q)] ?? 0
const middle = (values: number[]) => quantile(values, 0.5) || 100
