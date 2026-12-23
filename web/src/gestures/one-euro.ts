/**
 * The One Euro filter (Casiez, Roussel and Vogel, 2012): firm when the hand is
 * still, quick when it moves. A single cut-off would have to choose one.
 */
export class OneEuro {
  private readonly minCutoff: number
  private readonly beta: number
  private readonly speedCutoff: number
  private last: { time: number; raw: number; value: number; speed: number } | null = null

  constructor(minCutoff: number, beta: number, speedCutoff = 2) {
    this.minCutoff = minCutoff
    this.beta = beta
    this.speedCutoff = speedCutoff
  }

  next(time: number, raw: number): number {
    const last = this.last
    if (!last) {
      this.last = { time, raw, value: raw, speed: 0 }
      return raw
    }
    const step = time - last.time
    if (step <= 0) return last.value
    const speed = mix(last.speed, (raw - last.raw) / step, share(this.speedCutoff, step))
    const value = mix(last.value, raw, share(this.minCutoff + this.beta * Math.abs(speed), step))
    this.last = { time, raw, value, speed }
    return value
  }

  reset(): void {
    this.last = null
  }
}

const mix = (from: number, to: number, amount: number) => from + (to - from) * amount

function share(cutoff: number, step: number): number {
  const turns = 2 * Math.PI * cutoff * step
  return turns / (turns + 1)
}
