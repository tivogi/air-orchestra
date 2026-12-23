/**
 * Loud and soft come from the size of the stroke, as in real conducting. Height
 * cannot do it: the same hand goes up and down with every beat, and the volume
 * would swing with it.
 */
export class Dynamics {
  private loud = 0.24
  private goal = 0.55
  private now = 0.55
  private time = 0

  /** A new stroke. The range follows the person: a small gesturer can also reach forte. */
  stroke(size: number): void {
    this.loud = Math.max(0.12, size > this.loud ? this.loud + (size - this.loud) * 0.6 : this.loud * 0.985 + size * 0.015)
    this.goal = clamp(Math.log(size / (this.loud / 5)) / Math.log(5))
  }

  /** Louder or softer by hand, for whoever plays with the keyboard. */
  nudge(amount: number): void {
    this.goal = clamp(this.goal + amount)
  }

  /** From 0, very soft, to 1, very loud. It moves in about a fifth of a second, without steps. */
  level(time: number): number {
    const step = Math.max(0, Math.min(0.1, time - this.time))
    this.time = time
    this.now += (this.goal - this.now) * (1 - Math.exp(-step / 0.09))
    return this.now
  }
}

const clamp = (value: number) => Math.max(0, Math.min(1, value))
