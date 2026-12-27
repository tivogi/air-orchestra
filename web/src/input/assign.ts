import { palm, readHand, type Spot } from '../gestures/hand-shape.ts'
import { StrokeReader } from '../gestures/stroke.ts'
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

/** A hand that nobody saw for this long can be anywhere. */
const RECENT = 0.5
/** What a sure name is worth, as a distance: two hands closer than this are told apart by their names. */
const NAME = 0.04
/**
 * A lone hand that has the other name for this long, in seconds, while it moves
 * slowly, is the other hand. Names of a hand that goes faster than SLOW, in
 * heights of the picture per second, are blur: up to 41 % were wrong in our films.
 */
const INSISTS = 0.5
const SLOW = 0.8
/** A lone hand on the wrong side takes the baton after this long: at the start, and after the other one left. */
const EAGER = 0.4
const PATIENT = 2.5
/** Strokes that the free hand must give, with none from the baton in between, to take the baton. Pointing at a section is one. */
const CLAIMS = 2
/** How far apart those strokes can be, in seconds, and the smallest that counts, as a share of the picture. */
const TOGETHER = 1.6
const CLEAR = 0.08
/** After this long out of sight, a hand starts its stroke again. */
const BLINK = 0.2

/** Counts the strokes of one hand. */
class Beats {
  private reader = new StrokeReader()
  private seenAt = -Infinity

  /** Whether a stroke has just landed. */
  next(time: number, hand: Hand): boolean {
    if (time - this.seenAt > BLINK) this.reader.reset()
    this.seenAt = time
    const event = this.reader.next(time, 1 - hand.y)
    return event?.type === 'beat' && event.size >= CLEAR
  }
}

/**
 * Keeps each hand being itself. The detector names them again in every picture,
 * and blur turns a fast hand around: the name is then wrong and very sure of
 * itself. So where each hand was a moment ago decides, and the name only counts
 * when that says nothing. And whoever beats time conducts: a hand that rests in
 * the lap does not keep the baton because the detector called it the right one.
 */
export class HandKeeper {
  /** The side that conducts. Somebody who starts with the other hand is not wrong. */
  side: Side
  private baton: Place | null = null
  private other: Place | null = null
  private aloneSince: number | null = null
  /** Since when the only hand has the name of the other one. */
  private doubtSince: number | null = null
  private beats = { baton: new Beats(), other: new Beats() }
  private claims = 0
  private claimedAt = 0

  constructor(side: Side = 'right') {
    this.side = side
  }

  /** `taken` says that the baton has just gone from one hand to the other. */
  next(time: number, seen: readonly Seen[]): { baton: Hand | null; other: Hand | null; taken: boolean } {
    const hands = seen.slice(0, 2).map((s) => {
      const [x, y] = palm(s.points)
      return { hand: { x, y, fist: readHand(s.points).fist }, named: s.side === this.side ? s.sure : -s.sure }
    })
    const [b, o] = [this.recent(this.baton, time), this.recent(this.other, time)]
    // Positive means "this is the baton hand".
    const score = hands.map(({ hand, named }) => named * NAME + (o ? apart(hand, o) : 0) - (b ? apart(hand, b) : 0))
    let baton: Hand | null = null
    let other: Hand | null = null
    if (hands.length === 2) {
      const first = score[0]! >= score[1]!
      baton = hands[first ? 0 : 1]!.hand
      other = hands[first ? 1 : 0]!.hand
      this.doubtSince = null
    } else if (hands.length === 1) {
      const { hand, named } = hands[0]!
      // With only one hand in sight a moment ago, it is still that one, however far it went.
      let mine = b && o ? score[0]! >= 0 : b ? true : o ? false : named >= 0
      const last = mine ? b : o
      const fast = last !== null && Math.hypot(hand.x - last.x, hand.y - last.y) > SLOW * (time - last.time)
      if (mine === named >= 0 || fast) this.doubtSince = null
      else {
        this.doubtSince ??= time
        if (!(b && o) && time - this.doubtSince > INSISTS) {
          mine = !mine
          this.baton = this.other = this.doubtSince = null
        }
      }
      if (mine) baton = hand
      else other = hand
    } else this.doubtSince = null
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
    const taken = this.claimed(time, baton, other)
    if (taken) {
      ;[baton, other] = [other, baton]
      ;[this.baton, this.other] = [this.other, this.baton]
      this.side = this.side === 'left' ? 'right' : 'left'
    }
    if (baton) this.baton = { x: baton.x, y: baton.y, time }
    if (other) this.other = { x: other.x, y: other.y, time }
    return { baton, other, taken }
  }

  /** The free hand is beating time and the one with the baton is not. */
  private claimed(time: number, baton: Hand | null, other: Hand | null): boolean {
    if (baton && this.beats.baton.next(time, baton)) this.claims = 0
    if (!other || !this.beats.other.next(time, other)) return false
    this.claims = time - this.claimedAt < TOGETHER ? this.claims + 1 : 1
    this.claimedAt = time
    if (this.claims < CLAIMS) return false
    this.claims = 0
    this.beats = { baton: this.beats.other, other: this.beats.baton }
    return true
  }

  private recent(last: Place | null, time: number): Place | null {
    return last && time - last.time <= RECENT ? last : null
  }
}

/** Beating time is going up and down, so a jump in height says little about whose hand it is. */
const apart = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, (a.y - b.y) / 2)
