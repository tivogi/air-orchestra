/** Level of the usual gesture of a person: mezzo-forte. */
const USUAL = 0.55
/** From the softest to the loudest, a gesture grows five times. */
const RANGE = Math.log(5)
/** Two bars are enough to know how large somebody's usual gesture is. */
const FIRST = 8
/**
 * Whoever beats faster makes a smaller gesture, and does not mean softer: over
 * 830 strokes of Abbado, Bernstein and Dudamel, as this page reads them, size
 * goes with the time of the beat to the power of 0.8 (`size_with_pace` in the
 * results of the bench).
 */
const HASTE = 0.8

/**
 * Loud and soft come from the size of the stroke, as in real conducting. Height
 * cannot do it: the same hand goes up and down with every beat, and the volume
 * would swing with it.
 *
 * What counts as large is learnt from the first two bars and then stays. If it
 * kept adapting, somebody who never changes the gesture would hear a crescendo.
 */
export class Dynamics {
  private readonly first: number[] = []
  private readonly paces: number[] = []
  private usual = 0
  private pace = 0
  private soft = 0
  private loud = 0
  private goal = USUAL
  private now = USUAL
  private time = 0

  /** `period` is the tempo it was made at, in seconds per beat. */
  stroke(size: number, period: number): void {
    const s = this.meant(Math.log(size), Math.log(period))
    // A gesture out of the range opens it, so there is always somewhere to go.
    if (s > this.loud) this.loud += (s - this.loud) * 0.6
    else if (s < this.soft) this.soft += (s - this.soft) * 0.6
    this.goal = clamp((s - this.soft) / (this.loud - this.soft))
  }

  /** The size without the part that the tempo explains. It never turns a gesture that did not change into a louder or a softer one. */
  private meant(size: number, pace: number): number {
    if (this.first.length < FIRST) {
      this.first.push(size)
      this.paces.push(pace)
      this.usual = middle(this.first)
      this.pace = middle(this.paces)
      this.soft = this.usual - USUAL * RANGE
      this.loud = this.usual + (1 - USUAL) * RANGE
      return size
    }
    const change = size - this.usual
    const explained = HASTE * (pace - this.pace)
    if (change * explained <= 0) return size
    return this.usual + Math.sign(change) * Math.max(0, Math.abs(change) - Math.abs(explained))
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

function middle(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  return (sorted[(sorted.length - 1) >> 1]! + sorted[sorted.length >> 1]!) / 2
}
