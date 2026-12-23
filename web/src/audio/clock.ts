/**
 * The page counts time with `performance.now()`, the sound card with its own
 * clock, and what it plays is heard some milliseconds later. This says at which
 * moment of the sound card something must be played to be heard at a moment of
 * the page.
 */
export class HeardAt {
  private readonly context: AudioContext
  private offset: number | null = null

  constructor(context: AudioContext) {
    this.context = context
  }

  /** From seconds of the page to seconds of the sound card. */
  at(time: number): number {
    const stamp = this.context.getOutputTimestamp?.()
    const useful = stamp?.contextTime !== undefined && stamp.performanceTime !== undefined && stamp.contextTime > 0
    const now = useful
      ? stamp.contextTime! - stamp.performanceTime! / 1000
      : this.context.currentTime - performance.now() / 1000 - (this.context.outputLatency || this.context.baseLatency || 0)
    // The two clocks tremble when read. A jump is real: the output device changed.
    if (this.offset === null || Math.abs(now - this.offset) > 0.05) this.offset = now
    else this.offset += (now - this.offset) * 0.05
    return time + this.offset
  }

  /** Seconds between asking for a sound and hearing it. */
  get delay(): number {
    return this.offset === null ? 0 : this.context.currentTime - (performance.now() / 1000 + this.offset)
  }
}
