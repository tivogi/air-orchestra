import { palm, readHand, type Spot } from '../gestures/hand-shape.ts'
import type { Hand } from '../gestures/types.ts'

/** What the detector gives for each hand, with x already mirrored like a mirror. */
export interface Seen {
  points: readonly Spot[]
  /** Side of the person's body, and how sure the detector is. */
  side: 'left' | 'right'
  sure: number
}

const FAR = 0.25

/**
 * Keeps each hand being itself. The detector names them again in every picture
 * and sometimes swaps them, so where a hand was a moment ago weighs more than
 * its name.
 */
export class HandKeeper {
  private readonly batonSide: 'left' | 'right'
  private baton: { x: number; y: number; time: number } | null = null
  private other: { x: number; y: number; time: number } | null = null

  constructor(batonSide: 'left' | 'right' = 'right') {
    this.batonSide = batonSide
  }

  next(time: number, seen: readonly Seen[]): { baton: Hand | null; other: Hand | null } {
    const hands = seen.slice(0, 2).map((s) => {
      const [x, y] = palm(s.points)
      return { hand: { x, y, fist: readHand(s.points).fist }, named: s.side === this.batonSide ? s.sure : -s.sure }
    })
    // Positive means "this is the baton hand".
    const score = hands.map(({ hand, named }) => named * 0.5 + this.near(this.baton, hand, time) - this.near(this.other, hand, time))
    let baton: Hand | null = null
    let other: Hand | null = null
    if (hands.length === 2) {
      const first = score[0]! >= score[1]!
      baton = hands[first ? 0 : 1]!.hand
      other = hands[first ? 1 : 0]!.hand
    } else if (hands.length === 1) {
      if (score[0]! >= 0) baton = hands[0]!.hand
      else other = hands[0]!.hand
    }
    if (baton) this.baton = { x: baton.x, y: baton.y, time }
    if (other) this.other = { x: other.x, y: other.y, time }
    return { baton, other }
  }

  /** 1 if it is where that hand was, 0 if it is far or was seen long ago. */
  private near(last: { x: number; y: number; time: number } | null, hand: Hand, time: number): number {
    if (!last || time - last.time > 0.5) return 0
    return Math.max(0, 1 - Math.hypot(hand.x - last.x, hand.y - last.y) / FAR)
  }
}
