import weights from './hand-shape.json' with { type: 'json' }

/** A point of a hand in the picture. */
export type Spot = readonly [number, number]

export interface HandShape {
  fist: number
  open: number
}

/** The bars were chosen on practice people: see docs/EVALUATION.md. */
export const FIST_AT = weights.fist_at
export const OPEN_AT = weights.open_at

const [WRIST, INDEX, LITTLE] = [0, 5, 17]
const OTHERS = Array.from({ length: 21 }, (_, i) => i).filter((i) => i !== WRIST && i !== INDEX && i !== LITTLE)
const LIMIT = 6

/**
 * Writes 18 points of the hand using two edges of the palm as the ruler, so
 * the numbers do not change if the hand moves, turns, tilts or is mirrored.
 * It must stay equal to `shape` in training/src/hands/shape.py: a test compares them.
 */
export function shape(hand: readonly Spot[]): number[] {
  const [ox, oy] = hand[WRIST]!
  const ax = hand[INDEX]![0] - ox
  const ay = hand[INDEX]![1] - oy
  const bx = hand[LITTLE]![0] - ox
  const by = hand[LITTLE]![1] - oy
  let area = ax * by - ay * bx
  if (Math.abs(area) < 1e-9) area = 1e-9
  const u: number[] = []
  const v: number[] = []
  for (const i of OTHERS) {
    const x = hand[i]![0] - ox
    const y = hand[i]![1] - oy
    u.push(limit((x * by - y * bx) / area))
    v.push(limit((ax * y - ay * x) / area))
  }
  return [...u, ...v]
}

const limit = (value: number) => Math.max(-LIMIT, Math.min(LIMIT, value))

/** The chance that the hand is a fist, and that it is open. */
export function readHand(hand: readonly Spot[]): HandShape {
  const { middle, spread, w1, b1, w2, b2 } = weights
  const x = shape(hand).map((value, i) => (value - middle[i]!) / spread[i]!)
  const hidden = b1.map((bias, j) => Math.max(0, x.reduce((sum, value, i) => sum + value * w1[i]![j]!, bias)))
  const out = b2.map((bias, k) => hidden.reduce((sum, value, j) => sum + value * w2[j]![k]!, bias))
  const top = Math.max(...out)
  const raised = out.map((value) => Math.exp(value - top))
  const total = raised.reduce((sum, value) => sum + value, 0)
  return { fist: raised[1]! / total, open: raised[2]! / total }
}

/** The middle of the palm: steadier than the wrist and than any finger. */
export function palm(hand: readonly Spot[]): Spot {
  const [a, b, c] = [hand[WRIST]!, hand[INDEX]!, hand[LITTLE]!]
  return [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3]
}
