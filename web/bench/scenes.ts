import type { Part } from '../src/ghost/conducting.ts'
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

/** A hand that only rests, wanders and trembles: nothing should sound. */
export const RESTING = (): Part[] => [{ do: 'rest', seconds: 60 }]
