import { Maestro } from '../src/gestures/maestro.ts'
import { VISITOR, timing, type PodiumOptions } from '../src/gestures/podium.ts'
import { StrokeReader } from '../src/gestures/stroke.ts'
import type { Performance } from '../src/ghost/conducting.ts'
import { HandKeeper, type Seen } from '../src/input/assign.ts'

export interface Heard {
  /** When each beat of the score sounded. */
  sounded: number[]
  /** Beats read from the hand. */
  read: number
  /** Volume at each picture. */
  levels: { time: number; level: number }[]
  /** When the orchestra stood waiting. */
  waits: { from: number; to: number }[]
}

/** Runs the code of the page over a performance: one call per picture. */
export function listen(performance: Performance, options: PodiumOptions = timing(VISITOR), seen: (time: number) => boolean = () => true): Heard {
  const maestro = new Maestro(undefined, options)
  const heard: Heard = { sounded: [], read: 0, levels: [], waits: [] }
  let waiting = false
  for (const f of performance.frames) {
    const { slices, events, level, mood } = maestro.step({ time: f.time, baton: seen(f.time) ? { x: f.x, y: f.y, fist: 0 } : null, other: null })
    heard.levels.push({ time: f.time, level })
    if (mood === 'holding') {
      if (!waiting) heard.waits.push({ from: f.time, to: f.time })
      heard.waits.at(-1)!.to = f.time
    }
    waiting = mood === 'holding'
    heard.read += events.filter((e) => e.type === 'beat').length
    for (const slice of slices) if (Number.isInteger(slice.to) && slice.to > slice.from) heard.sounded[slice.to] = slice.end
  }
  return heard
}

/** One film of films.ts: what the detector answered for each picture. */
export interface Film {
  period: number
  size: number
  shutter: number
  before: number
  /** For each hand found: x, y, whether its name was right, how sure the name was, and how closed it looked. */
  pictures: [number, number, 0 | 1, number, number][][]
}

/** A hand with its palm there. Only the palm and the name decide who conducts. */
const handAt = (x: number, y: number): Seen['points'] => Array.from({ length: 21 }, (_, i) =>
  i === 0 ? [x, y + 0.08] : [x + (Math.floor((i - 1) / 4) - 2) * 0.02, y - 0.04 - ((i - 1) % 4) * 0.025])

/** The whole way from what the detector says to the music, with a filmed hand. */
export function conduct(film: Film, options: PodiumOptions) {
  const FPS = 30
  const keeper = new HandKeeper('right')
  const maestro = new Maestro(undefined, options)
  const sounded: number[] = []
  let [lost, misnamed, orphan, moving] = [0, 0, 0, 0]
  film.pictures.forEach((found, i) => {
    const time = i / FPS
    const seen = found.map(([x, y, right, sure]): Seen => ({ points: handAt(x, y), side: right ? 'right' : 'left', sure }))
    const { baton, taken } = keeper.next(time, seen)
    for (const s of maestro.step({ time, baton, other: null, taken }).slices) if (Number.isInteger(s.to) && s.to > s.from) sounded.push(s.end)
    if (time < film.before + film.period) return
    moving++
    if (!found.length) lost++
    else if (!found[0]![2]) misnamed++
    if (found.length && !baton) orphan++
  })
  const from = film.before + film.period
  const end = film.pictures.length / FPS
  const edges = [from, ...sounded, end]
  return {
    /** Shares of the pictures in which the hand moves. */
    lost: lost / moving, misnamed: misnamed / moving, orphan: orphan / moving,
    played: Math.min(1, sounded.filter((t) => t < end).length / Math.floor((end - from) / film.period)),
    longest_gap: Math.max(...edges.slice(1).map((t, i) => t - edges[i]!)),
  }
}

/**
 * The usual answer: a beat sounds once the hand has landed. It reads the hand
 * with the same reader as ours, so the only difference is that it promises
 * nothing. The sound needs `ahead` seconds from the picture that showed it.
 */
export function answer(performance: Performance, options: PodiumOptions = timing(VISITOR)): number[] {
  const reader = new StrokeReader()
  const sounded: number[] = []
  for (const f of performance.frames) if (reader.next(f.time, 1 - f.y)?.type === 'beat') sounded.push(f.time + options.ahead)
  return sounded
}

/**
 * The other usual answer: smooth the hand, measure the last gap and let the
 * music run at that tempo, moving its phase to each beat. It never waits.
 */
export function runOn(performance: Performance, options: PodiumOptions = timing(VISITOR)): number[] {
  const sounded: number[] = []
  let smooth = 0
  let last = 0
  let gap = 0.6
  let down = false
  let next = Infinity
  let low = { time: 0, y: 0 }
  performance.frames.forEach((f, i) => {
    const y = i ? smooth + (f.y - smooth) * 0.35 : f.y
    const going = y > smooth + 0.0008
    const rising = y < smooth - 0.0008
    if (going) { down = true; low = { time: f.time, y } }
    if (down && rising) {
      down = false
      if (low.time - last > 0.24) {
        if (last && low.time - last < 1.7) gap = low.time - last
        last = low.time
        next = last + gap
      }
    }
    smooth = y
    while (next + options.lead <= f.time + options.ahead) { sounded.push(next + options.lead); next += gap }
  })
  return sounded
}
