import { palm, readHand, type Spot } from '../gestures/hand-shape.ts'
import type { Hand } from '../gestures/types.ts'

/** What the detector gives for each hand, with x already mirrored like a mirror. */
export interface Seen {
  points: readonly Spot[]
  /** Side of the person's body, and how sure the detector is. */
  side: 'left' | 'right'
  sure: number
}

type Side = 'left' | 'right'
type Place = { x: number; y: number; time: number }

const FAR = 0.25
/** A lone hand on the wrong side takes the baton after this long: at the start, and after the other one left. */
const EAGER = 0.4
const PATIENT = 2.5

/**
 * Keeps each hand being itself. The detector names them again in every picture
 * and sometimes swaps them, so where a hand was a moment ago weighs more than
 * its name.
 */
export class HandKeeper {
  /** The side that conducts. Somebody who starts with the other hand is not wrong. */
  side: Side
  private baton: Place | null = null
  private other: Place | null = null
  private aloneSince: number | null = null

  constructor(side: Side = 'right') {
    this.side = side
  }

  next(time: number, seen: readonly Seen[]): { baton: Hand | null; other: Hand | null } {
    const hands = seen.slice(0, 2).map((s) => {
      const [x, y] = palm(s.points)
      return { hand: { x, y, fist: readHand(s.points).fist }, named: s.side === this.side ? s.sure : -s.sure }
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
    if (baton || !other) this.aloneSince = null
    else {
      this.aloneSince ??= time
      if (time - this.aloneSince > (this.baton ? PATIENT : EAGER)) {
        this.side = this.side === 'left' ? 'right' : 'left'
        this.other = null
        baton = other
        other = null
      }
    }
    if (baton) this.baton = { x: baton.x, y: baton.y, time }
    if (other) this.other = { x: other.x, y: other.y, time }
    return { baton, other }
  }

  /** 1 if it is where that hand was, 0 if it is far or was seen long ago. */
  private near(last: Place | null, hand: Hand, time: number): number {
    if (!last || time - last.time > 0.5) return 0
    return Math.max(0, 1 - Math.hypot(hand.x - last.x, hand.y - last.y) / FAR)
  }
}
