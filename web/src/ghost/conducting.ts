/**
 * Conductors with a known truth.
 *
 * The movement follows Verhoeff, "A Minimal Mathematical Model for Conducting
 * Patterns" (arXiv 2604.10356): from a preparation point down to the ictus and
 * back, with flat tangents and a quintic law that goes from even movement to a
 * marked beat. What a person and a webcam add is ours: uneven beats, their own
 * share of time going up, tremor, noise, uneven frames and lost ones.
 *
 * The model puts the beat at the lowest point, and so does the detector. That
 * makes "it finds the beats" a weak claim. The useful questions are the others:
 * does it start with one upbeat, wait, hold, slow down and start again?
 */
import { Random } from './random.ts'

export interface Stroke { from: number; to: number; size: number }

export interface Performance {
  /** One stroke per beat, upbeats included: `to` is the moment of the beat. */
  strokes: Stroke[]
  /** Holds: from the beat that is held to the start of the next upbeat. */
  holds: { from: number; to: number }[]
  frames: { time: number; x: number; y: number }[]
  end: number
}

export type Part =
  /** `sway`: the hand keeps drawing a small circle, once per second, while it holds. */
  | { do: 'rest'; seconds: number; sway?: number }
  /** Beats, with the tempo of each one. The first one after a rest is an upbeat. */
  | { do: 'beats'; bpm: number[]; size?: number | number[] }

export interface Webcam { fps?: number; noise?: number; lost?: number }

export function perform(seed: number, script: (random: Random) => Part[], set: Webcam = {}): Performance {
  const random = new Random(seed)
  const parts = script(random)
  const lift = random.between(0.42, 0.58)
  const balance = random.between(0.35, 1)
  const uneven = random.between(0.006, 0.022)
  const strokes: Stroke[] = []
  const holds: Performance['holds'] = []
  const sways: { from: number; to: number; size: number }[] = []
  let now = 0
  let usual = random.between(0.12, 0.3)
  for (const part of parts) {
    if (part.do === 'rest') {
      if (strokes.length) holds.push({ from: now, to: now + part.seconds })
      if (part.sway) sways.push({ from: now, to: now + part.seconds, size: part.sway })
      now += part.seconds
      continue
    }
    part.bpm.forEach((bpm, i) => {
      const size = typeof part.size === 'number' ? part.size : (part.size?.[i] ?? usual * (1 + random.bell() * 0.08))
      const to = now + (60 / bpm) * (1 + random.bell() * uneven)
      strokes.push({ from: now, to, size })
      now = to
    })
    usual *= random.between(0.9, 1.1)
  }
  const end = now + 0.6

  const base = random.between(0.3, 0.45)
  const tremor = random.between(0.0003, 0.002)
  const shake = random.between(7, 11)
  const wander = random.between(0.004, 0.012)
  let k = 0
  const height = (time: number): number => {
    while (k < strokes.length - 1 && time >= strokes[k]!.to && time >= strokes[k + 1]!.from) k++
    while (k > 0 && time < strokes[k]!.from) k--
    const s = strokes[k]!
    let lifted = 0
    if (s && time > s.from && time < s.to) {
      const part = (time - s.from) / (s.to - s.from)
      lifted = part < lift ? smooth(ease(1 + balance, 1 - balance, part / lift)) : 1 - smooth(ease(1 - balance, 1 + balance, (part - lift) / (1 - lift)))
      lifted *= s.size
    } else if (s && time >= s.to && k === strokes.length - 1) {
      lifted = Math.min(1, (time - s.to) / 0.3) * s.size * 0.3
    }
    const sway = sways.find((w) => time > w.from && time < w.to)
    if (sway) lifted += (sway.size / 2) * (1 - Math.cos(2 * Math.PI * (time - sway.from)))
    return base + lifted + tremor * Math.sin(2 * Math.PI * shake * time) + wander * Math.sin(time * 0.7 + seed)
  }

  return { strokes, holds, frames: film(random, height, end, set), end }
}

/** What a webcam makes of a hand at these heights: uneven pictures, blur, noise and a few lost ones. */
export function film(random: Random, height: (time: number) => number, end: number, set: Webcam = {}): Performance['frames'] {
  const fps = set.fps ?? random.pick([24, 30, 30, 60])
  const noise = set.noise ?? random.between(0.0015, 0.004)
  const lost = set.lost ?? random.between(0, 0.03)
  const frames: Performance['frames'] = []
  let slow = 0
  let gone = 0
  for (let time = 0; time < end; time += (1 / fps) * random.between(0.85, 1.15)) {
    if (gone > 0) gone--
    else if (random.unit() < lost / 3) gone = Math.floor(random.between(1, 5))
    // A sensor gathers light for a while: a fast hand is an average, not a point.
    let y = 0
    for (let i = 0; i < 4; i++) y += height(time - (i / 4) * Math.min(0.016, 0.5 / fps)) / 4
    slow = slow * 0.7 + random.bell() * noise * 0.6
    if (gone === 0) frames.push({ time, x: 0.6, y: 1 - (y + slow + random.bell() * noise * 0.7) })
  }
  return frames
}

/** Flat tangents at both ends: the vertical part of the Hermite segment. */
const smooth = (u: number) => u * u * (3 - 2 * u)

/** Verhoeff's law for the speed along the path. */
function ease(a: number, b: number, t: number): number {
  return a * t + (-6 * a - 4 * b + 10) * t ** 3 + (8 * a + 7 * b - 15) * t ** 4 + (-3 * a - 3 * b + 6) * t ** 5
}
