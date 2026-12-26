import { Maestro } from '../src/gestures/maestro.ts'
import { VISITOR, timing, type PodiumOptions } from '../src/gestures/podium.ts'
import { StrokeReader } from '../src/gestures/stroke.ts'
import type { Performance } from '../src/ghost/conducting.ts'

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
