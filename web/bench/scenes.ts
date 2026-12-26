import { film, type Part, type Performance } from '../src/ghost/conducting.ts'
import type { Random } from '../src/ghost/random.ts'

const many = (n: number, make: (i: number) => number) => Array.from({ length: n }, (_, i) => make(i))
const start: Part = { do: 'rest', seconds: 1.5 }

/** Tempo that breathes: small steps that remember each other. */
function breathing(random: Random, bpm: number, n: number, amount: number): number[] {
  let pace = 0
  return many(n, () => {
    pace = pace * 0.9 + random.bell() * amount
    return bpm * Math.exp(pace)
  })
}

export const SCENES: Record<string, (random: Random) => Part[]> = {
  steady: (r) => [start, { do: 'beats', bpm: many(40, () => 0).map(((b) => () => b)(r.between(56, 150))) }],
  breathing: (r) => [start, { do: 'beats', bpm: breathing(r, r.between(60, 140), 48, 0.03) }],
  slowing: (r) => {
    const bpm = r.between(84, 130)
    return [start, { do: 'beats', bpm: [...many(12, () => bpm), ...many(6, (i) => bpm * 0.92 ** (i + 1))] }]
  },
  pushing: (r) => {
    const bpm = r.between(66, 100)
    return [start, { do: 'beats', bpm: [...many(12, () => bpm), ...many(6, (i) => bpm * 1.07 ** (i + 1))] }]
  },
  step: (r) => {
    const [bpm, change] = [r.between(70, 120), r.pick([0.75, 1.3])]
    return [start, { do: 'beats', bpm: [...many(10, () => bpm), ...many(10, () => bpm * change)] }]
  },
  hold: (r) => {
    const [a, b] = [r.between(64, 132), r.between(64, 132)]
    return [
      start, { do: 'beats', bpm: many(9, () => a) }, { do: 'rest', seconds: r.between(1.2, 5) },
      { do: 'beats', bpm: many(9, () => b) }, { do: 'rest', seconds: r.between(1.2, 4) }, { do: 'beats', bpm: many(6, () => a) },
    ]
  },
  hush: (r) => {
    const bpm = r.between(70, 126)
    return [start, { do: 'beats', bpm: many(12, () => bpm), size: 0.25 }, { do: 'beats', bpm: many(12, () => bpm), size: 0.055 }]
  },
}

/** The hand holds a chord and keeps moving a little, as many conductors do. */
export const SWAYING = (r: Random): Part[] => {
  const bpm = r.between(64, 126)
  return [start, { do: 'beats', bpm: many(9, () => bpm) }, { do: 'rest', seconds: 5, sway: 0.03 }, { do: 'beats', bpm: many(6, () => bpm) }]
}

/** Beats before the stop of a clumsy performance, and seconds that it lasts. */
export const CLUMSY_BEATS = 40
export const CLUMSY_STOP = 4
/**
 * Somebody who never did this: the beat wanders, one stroke in seventeen is
 * almost nothing, and one in twenty-five comes late. These shares are ours:
 * nobody has counted yet what beginners do in front of this page.
 */
export const CLUMSY = (r: Random): Part[] => {
  const pace = r.between(64, 116)
  const usual = r.between(0.09, 0.24)
  const stroke = () => (r.unit() < 0.06 ? 0.12 : Math.exp(r.bell() * 0.3))
  const beat = () => pace * Math.exp(r.bell() * 0.09) * (r.unit() < 0.04 ? 0.62 : 1)
  const some = (n: number): Part => ({ do: 'beats', bpm: many(n, beat), size: many(n, (i) => usual * (i ? stroke() : 1)) })
  return [start, some(CLUMSY_BEATS), { do: 'rest', seconds: CLUMSY_STOP }, some(4)]
}

/** Things people do in front of a camera before they conduct. Nothing should sound. */
export const IDLE: Record<string, (random: Random) => Performance['frames']> = {
  resting: (r) => film(r, moving(r, []), 8),
  waving: (r) => film(r, moving(r, [[1, 0.3, 0], [4.5, 0.3, r.between(0.02, 0.04)], [5.5, 0, 0]]), 8),
  'scratching their head': (r) => film(r, moving(r, [[1, 0.35, 0], [r.between(3.5, 5), 0.35, r.between(0.015, 0.03)], [6, 0, 0]]), 8),
  'adjusting their glasses': (r) => film(r, moving(r, [[1, 0.35, 0], [r.between(2, 2.8), 0.35, 0.008], [3.6, 0, 0]]), 8),
}

/** Goes from height to height, each one reached at its time, trembling a little faster than twice a second on the way. */
function moving(r: Random, steps: [number, number, number][]): (time: number) => number {
  const base = r.between(0.2, 0.35)
  const wander = r.between(0.004, 0.012)
  const pace = r.between(2, 3.5)
  return (time) => {
    let [from, at] = [0.3, 0]
    for (const [until, height, tremble] of steps) {
      if (time < until) {
        const part = Math.min(1, Math.max(0, (time - from) / 0.7))
        return base + at + (height - at) * part * part * (3 - 2 * part) + (tremble / 2) * Math.sin(2 * Math.PI * pace * time) + wander * Math.sin(time * 0.7)
      }
      ;[from, at] = [until, height]
    }
    return base + at + wander * Math.sin(time * 0.7)
  }
}
