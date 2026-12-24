/** What is under the mouse or the finger. */
export type Under = 'desk' | 'section' | null

/** How much lower than the usual landing a hand must be, in shares of the screen, to be on its way to a section. */
const BELOW = 0.08
/** Pixels a finger moves before it stops being a tap and becomes a baton. */
const TAP = 12
/** A mouse that trembles on the table does not take the baton from the keyboard. Share of the screen. */
const STILL = 0.06

/**
 * A mouse or a finger is the baton and also what presses the buttons. This
 * says which of the two it is being, so that calling a section is not heard as
 * a beat and the orchestra goes on meanwhile.
 */
export class Pointer {
  x = 0.7
  y = 0.45
  /** It is here to conduct. With the keyboard, or before it moves, it is not. */
  seen = false
  /** This gesture moved: what it ends on was not pressed. */
  dragged = false
  private readonly touch: boolean
  private under: Under = null
  private down: { x: number; y: number } | null = null
  private resting: { x: number; y: number } | null = null
  /** How low the strokes of this person land. */
  private usual: number | null = null
  private lowest = 0
  /** Beats in a row that landed over a section. */
  private below = 0

  constructor(touch = false) {
    this.touch = touch
  }

  /** `size` is the screen, in pixels. The finger covers what it touches, so the baton goes a little above it. */
  move(px: number, py: number, under: Under, size: { width: number; height: number }): void {
    if (this.touch && !this.down) return
    if (this.down && Math.hypot(px - this.down.x, py - this.down.y) > TAP) this.dragged = true
    this.under = under
    this.x = Math.max(0.02, Math.min(0.98, px / size.width))
    this.y = (py - (this.touch ? 70 : 0)) / size.height
    this.lowest = Math.max(this.lowest, this.y)
    if (this.resting && Math.hypot(this.x - this.resting.x, this.y - this.resting.y) < STILL) return
    this.resting = null
    this.seen = !this.touch || !under || this.dragged
  }

  press(px: number, py: number, under: Under, size: { width: number; height: number }): void {
    this.down = { x: px, y: py }
    this.dragged = false
    this.move(px, py, under, size)
  }

  lift(): void {
    this.down = null
    if (this.touch) this.seen = false
  }

  /** Somebody beats time with the keyboard: the mouse lets go until it really moves. */
  rest(): void {
    this.resting = { x: this.x, y: this.y }
    this.seen = false
  }

  /** The orchestra heard a beat: so low goes this hand. */
  landed(): void {
    const low = this.lowest
    this.lowest = this.y
    // Once, it was on its way to press something. Twice, this person beats down there.
    this.below = this.away ? this.below + 1 : 0
    if (this.below === 1) return
    this.usual = this.usual === null ? low : this.usual + (low - this.usual) * 0.5
  }

  /** On its way to press something, and not conducting. Whoever beats time low on the screen is still conducting. */
  get away(): boolean {
    if (this.touch || !this.seen) return false
    if (this.under === 'desk') return true
    return this.under === 'section' && this.usual !== null && this.y > this.usual + BELOW
  }
}
