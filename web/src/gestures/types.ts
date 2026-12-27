/** Times are seconds and arrive with the data: nothing here reads a clock. */

/** A hand in the picture. x and y go from 0 to 1, with y growing downwards. */
export interface Hand {
  x: number
  y: number
  /** How sure we are that it is a fist, from 0 to 1. */
  fist: number
}

export interface Frame {
  time: number
  /** The hand that beats time. */
  baton: Hand | null
  /** The hand that wakes the sections and cuts. */
  other: Hand | null
  /** The hand that beats time went to touch something. The orchestra goes on alone for a while. */
  away?: boolean
  /** The baton has just gone to the other hand, which is somewhere else. */
  taken?: boolean
}

export type GestureEvent =
  | { type: 'upbeat'; time: number }
  | { type: 'beat'; time: number; ictus: number; size: number }
  | { type: 'hold'; time: number }
  | { type: 'release'; time: number }
  | { type: 'cut'; time: number }
  /** Somebody pointed at a section. It is heard from the next beat, and seen at once. */
  | { type: 'cue'; time: number; section: number }
  | { type: 'hand_lost'; time: number }
  | { type: 'hand_back'; time: number }
