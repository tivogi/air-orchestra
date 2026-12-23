import { Maestro } from '../src/gestures/maestro.ts'
import { VISITOR, type PodiumOptions } from '../src/gestures/podium.ts'
import type { Performance } from '../src/ghost/conducting.ts'

export interface Heard {
  /** When each beat of the score sounded. */
  sounded: number[]
  /** Beats read from the hand. */
  read: number
  /** Volume at each picture. */
  levels: { time: number; level: number }[]
}

/** Runs the code of the page over a performance: one call per picture. */
export function listen(performance: Performance, options: PodiumOptions = VISITOR): Heard {
  const maestro = new Maestro(undefined, options)
  const heard: Heard = { sounded: [], read: 0, levels: [] }
  for (const f of performance.frames) {
    const { slices, events, level } = maestro.step({ time: f.time, baton: { x: f.x, y: f.y, fist: 0 }, other: null })
    heard.levels.push({ time: f.time, level })
    heard.read += events.filter((e) => e.type === 'beat').length
    for (const slice of slices) if (Number.isInteger(slice.to) && slice.to > slice.from) heard.sounded[slice.to] = slice.end
  }
  return heard
}

/** What most demos do: the next note sounds when the hand stops going down. */
export function react(performance: Performance, ahead: number): number[] {
  const sounded: number[] = []
  let before = performance.frames[0]!
  let down = false
  for (const f of performance.frames.slice(1)) {
    const going = f.y > before.y
    if (down && !going && f.time - (sounded.at(-1) ?? -1) > 0.24) sounded.push(f.time + ahead)
    down = going
    before = f
  }
  return sounded
}

/**
 * A better usual answer: smooth the hand, measure the last gap and let the
 * music run at that tempo, moving its phase to each beat. It never waits.
 */
export function runOn(performance: Performance, options: PodiumOptions = VISITOR): number[] {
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
