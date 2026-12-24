import type { Journey } from '../concert.ts'
import { ODE } from '../score/score.ts'
import { BRONZE, FELT, HALL, VELVET } from './colours.ts'
import { FONT, engrave } from './engrave.ts'
import { SIGN, TUNE, tempoWord } from './notation.ts'

export interface Words { title: string; line: string; lasted: string; tempo: string; held: string; called: string; music: string; signature: string }

export const W = 1080
export const H = 1350
/** Drawn at twice its size, so that the notes stay sharp when somebody prints it or zooms in. */
const SHARP = 2
/** A line for each phrase of four bars, which is how the tune is built. */
const ROWS = 12
const PER_ROW = ODE.beats / ROWS
const GAP = 8.6
const LEFT = 72
const RIGHT = W - 72
/** Clef and key signature take this much. */
const HEAD = GAP * 6.6
/** A chord held for a minute would leave no room for its neighbours, so it takes the room of this many beats. */
const LONGEST = 3.5

/**
 * The same score, as this person played it. Notes are as far apart as they
 * sounded, lines are as thick as they were loud, and each hold has its sign.
 * Nobody else has this one.
 */
export function poster(journey: Journey, words: Words, sections: Record<string, string>): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = W * SHARP
  canvas.height = H * SHARP
  const g = canvas.getContext('2d')!
  g.scale(SHARP, SHARP)
  g.fillStyle = HALL
  g.fillRect(0, 0, W, H)
  g.fillStyle = VELVET
  g.beginPath()
  g.moveTo(0, H - 170)
  g.quadraticCurveTo(W / 2, H - 214, W, H - 170)
  g.lineTo(W, H)
  g.lineTo(0, H)
  g.fill()

  g.fillStyle = FELT
  g.font = '700 76px "Old Standard TT"'
  g.fillText(words.title, LEFT - 3, 112)
  g.font = 'italic 32px "Old Standard TT"'
  g.fillText(words.line, LEFT, 160)

  const time = timing(journey)
  const level = loudness(journey)
  const total = Math.max(1, (journey.moments.at(-1)?.time ?? 1) - (journey.moments[0]?.time ?? 0))
  for (let row = 0; row < ROWS; row++) {
    const first = row * PER_ROW
    const end = first + PER_ROW
    const from = time(first)
    const span = Math.max(0.001, time(end) - from)
    const room = RIGHT - LEFT - HEAD
    const x = (beat: number) => LEFT + HEAD + ((time(beat) - from) / span) * room
    const middle = 236 + row * 78
    // Where a point of the line falls in the music. The clef belongs to the first note.
    const beats = Array.from({ length: PER_ROW * 4 + 1 }, (_, i) => first + i / 4)
    const beatAt = (at: number) => beats.findLast((b) => x(b) <= at) ?? first
    const y = (place: number, at: number) => {
      const loud = level(beatAt(at))
      return middle + (2 - place / 2) * GAP * (0.84 + loud * 0.4) - (loud - 0.45) * 9
    }
    g.strokeStyle = FELT
    g.lineCap = 'butt'
    for (let line = 0; line < 5; line++) {
      for (let at = LEFT; at < RIGHT; at += 6) {
        g.lineWidth = 0.6 + level(beatAt(at)) * 1.9
        g.beginPath()
        g.moveTo(at, y(line * 2, at))
        g.lineTo(Math.min(RIGHT, at + 6.4), y(line * 2, Math.min(RIGHT, at + 6)))
        g.stroke()
      }
    }
    const sign = (text: string, at: number, high: number, size: number, colour = FELT) => {
      g.font = `${size}px ${FONT}`
      g.fillStyle = colour
      g.fillText(text, at, high)
    }
    sign(SIGN.clef, LEFT + 3, y(2, LEFT + 10), GAP * 4)
    sign(SIGN.sharp, LEFT + GAP * 3.2, y(8, LEFT + 30), GAP * 4)
    sign(SIGN.sharp, LEFT + GAP * 4.2, y(5, LEFT + 40), GAP * 4)
    const bar = (at: number, width: number) => {
      g.strokeStyle = FELT
      g.lineWidth = width
      g.beginPath()
      g.moveTo(at, y(8, at))
      g.lineTo(at, y(0, at))
      g.stroke()
    }
    for (let at = first + 4; at < end; at += 4) bar(x(at) - GAP * 0.95, 1.1)
    if (end < ODE.beats) bar(RIGHT - 0.5, 1.1)
    else {
      bar(RIGHT - GAP * 0.95, 1.1)
      bar(RIGHT - GAP * 0.2, GAP * 0.4)
    }
    const inside = (beat: number) => beat >= first && beat < end
    engrave(g, TUNE, {
      gap: GAP, thin: 0.9, from: LEFT + HEAD - GAP * 1.1, to: RIGHT - GAP * 0.3, y,
      x: (note) => (inside(note.at) ? x(note.at) : null),
      look: () => ({ colour: FELT }),
    })
    for (const held of journey.holds) {
      if (!inside(held.beat)) continue
      const note = TUNE.findLast((n) => n.at <= held.beat)!
      const where = x(Math.max(first, note.at)) + GAP * 0.6
      g.textAlign = 'center'
      sign(SIGN.fermata, where, y(Math.max(8, note.place + 6.8), where) - GAP * 0.9, GAP * (4 + Math.min(2.4, held.seconds * 0.4)), BRONZE)
      g.textAlign = 'left'
    }
    g.font = 'italic 19px "Old Standard TT"'
    g.fillStyle = BRONZE
    const entries = journey.calls.filter((c) => inside(c.beat)).map((c) => ({ x: x(c.beat), text: sections[ODE.sections[c.section]!.id] ?? '' }))
    // The low A hangs under the staff, where the names are written.
    const low = TUNE.filter((n) => inside(n.at) && n.place < -2).map((n) => x(n.at) - GAP * 1.6)
    for (const label of labels(entries, (text) => g.measureText(text).width, RIGHT, low)) g.fillText(label.text, label.x, y(0, label.x) + GAP * 2.8)
  }

  const speeds = beatsPerMinute(journey.moments)
  const facts: [string, string][] = [
    [words.lasted, `${Math.floor(total / 60)}:${String(Math.round(total) % 60).padStart(2, '0')}`],
    [words.tempo, speeds.length ? `${tempoWord(middle(speeds))}, ${Math.round(quantile(speeds, 0.1))}–${Math.round(quantile(speeds, 0.9))}` : '–'],
    [words.held, String(journey.holds.length)],
    [words.called, String(journey.calls.length)],
  ]
  const NAME = '500 25px "Alegreya Sans"'
  const VALUE = '700 42px "Old Standard TT"'
  const width = (font: string, text: string) => ((g.font = font), g.measureText(text).width)
  const widths = facts.map(([name, value]) => Math.max(width(NAME, name), width(VALUE, value)))
  const between = (RIGHT - LEFT - widths.reduce((a, b) => a + b, 0)) / (facts.length - 1)
  g.fillStyle = FELT
  let at = LEFT
  facts.forEach(([name, value], i) => {
    g.font = NAME
    g.fillText(name, at, H - 114)
    g.font = VALUE
    g.fillText(value, at, H - 69)
    at += widths[i]! + between
  })
  g.font = 'italic 21px "Old Standard TT"'
  g.fillText(words.music, LEFT, H - 27)
  g.textAlign = 'right'
  g.fillText(words.signature, RIGHT, H - 27)
  return canvas
}

export interface Label { x: number; text: string }
/** Width of a low note with its ledger lines. */
const NOTE = GAP * 3.2

/** Names that would touch are written together. None goes past the end of the line or over a low note, which starts at one of `low`. */
export function labels(entries: Label[], width: (text: string) => number, right: number, low: number[] = []): Label[] {
  const out: (Label & { asked: number })[] = []
  for (const entry of [...entries].sort((a, b) => a.x - b.x)) {
    let label = { ...entry, asked: entry.x }
    for (;;) {
      label.x = Math.min(label.asked, right - width(label.text))
      for (const note of low) if (label.x < note + NOTE && label.x + width(label.text) > note) label.x = note - width(label.text)
      const before = out.at(-1)
      if (!before || before.x + width(before.text) + 10 < label.x) break
      out.pop()
      label = { x: 0, asked: before.asked, text: `${before.text}, ${label.text.toLowerCase()}` }
    }
    out.push(label)
  }
  return out.map(({ x, text }) => ({ x, text }))
}

/** When each beat sounded, also between beats and past the ends. A hold makes its beat long. */
export function timing(journey: Journey): (beat: number) => number {
  const { moments } = journey
  if (moments.length < 2) return (beat) => beat * 0.6
  const usual = 60 / middle(beatsPerMinute(moments))
  const times = [0]
  moments.slice(1).forEach((m, i) => {
    const before = moments[i]!
    const beats = m.beat - before.beat
    times.push(times[i]! + Math.min(m.time - before.time, (beats - 1 + LONGEST) * usual))
  })
  return (beat) => {
    const first = moments[0]!
    const last = moments.at(-1)!
    if (beat <= first.beat) return (beat - first.beat) * usual
    if (beat >= last.beat) return times.at(-1)! + (beat - last.beat) * usual
    const i = moments.findIndex((m) => m.beat > beat)
    const [a, b] = [moments[i - 1]!, moments[i]!]
    return times[i - 1]! + ((beat - a.beat) / (b.beat - a.beat)) * (times[i]! - times[i - 1]!)
  }
}

/** How loud it was at any beat, from 0 to 1. */
function loudness({ moments }: Journey): (beat: number) => number {
  return (beat) => {
    const i = moments.findIndex((m) => m.beat > beat)
    if (!moments.length) return 0.4
    if (i <= 0) return (i < 0 ? moments.at(-1)! : moments[0]!).level
    const [a, b] = [moments[i - 1]!, moments[i]!]
    return a.level + ((beat - a.beat) / (b.beat - a.beat)) * (b.level - a.level)
  }
}

/** In quarter notes, also for somebody who beats half notes. */
export function beatsPerMinute(moments: Journey['moments']): number[] {
  return moments.slice(1).map((m, i) => (60 * (m.beat - moments[i]!.beat)) / (m.time - moments[i]!.time)).filter((v) => v > 25 && v < 240)
}

const quantile = (values: number[], q: number) => [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) * q)] ?? 0
const middle = (values: number[]) => quantile(values, 0.5) || 100
