/** Level of the usual gesture of a person: mezzo-forte. */
const USUAL = 0.55
/** From the softest to the loudest, a gesture grows five times. */
const RANGE = Math.log(5)
/** Two bars are enough to know how large somebody's usual gesture is. */
const FIRST = 8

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
  private soft = 0
  private loud = 0
  private goal = USUAL
  private now = USUAL
  private time = 0

  stroke(size: number): void {
    const s = Math.log(size)
    if (this.first.length < FIRST) {
      this.first.push(s)
      const usual = middle(this.first)
      this.soft = usual - USUAL * RANGE
      this.loud = usual + (1 - USUAL) * RANGE
    }
    // A gesture out of the range opens it, so there is always somewhere to go.
    else if (s > this.loud) this.loud += (s - this.loud) * 0.6
    else if (s < this.soft) this.soft += (s - this.soft) * 0.6
    this.goal = clamp((s - this.soft) / (this.loud - this.soft))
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
