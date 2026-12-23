/**
 * Five strings. Each line of the staff follows a damped wave equation: a hand
 * bends it, a beat plucks it, and when nobody touches it, it rings and rests.
 */
const POINTS = 160
/** The movement is calculated at this pace whatever the screen does. */
const STEP = 1 / 240
/** Lines may come this close, in spaces of the staff, and never cross. */
const NEAREST = 0.5

export interface Pull {
  /** 0 left, 1 right. */
  x: number
  /** In spaces of the staff, from the middle line, upwards. */
  height: number
  /** How strongly it holds the lines, from 0 to 1. */
  force: number
}

export class Staff {
  private readonly y = Array.from({ length: 5 }, () => new Float32Array(POINTS))
  private readonly v = Array.from({ length: 5 }, () => new Float32Array(POINTS))
  private readonly shown = Array.from({ length: 5 }, () => new Float32Array(POINTS))
  private left = 0

  advance(seconds: number, pulls: readonly Pull[]): void {
    this.left = Math.min(this.left + seconds, 0.1)
    while (this.left >= STEP) {
      this.left -= STEP
      this.step(pulls)
    }
    this.untangle()
  }

  /** Displacement of a line, in spaces, upwards. Line 0 is the bottom one. */
  at(line: number, x: number): number {
    const place = Math.max(0, Math.min(POINTS - 1.001, x * (POINTS - 1)))
    const i = Math.floor(place)
    const row = this.shown[line]!
    return row[i]! + (row[i + 1]! - row[i]!) * (place - i)
  }

  /** Displacement at any height of the staff, so the notes ride on the lines. */
  between(position: number, x: number): number {
    const place = Math.max(0, Math.min(4, position / 2))
    const low = Math.min(3, Math.floor(place))
    return this.at(low, x) + (this.at(low + 1, x) - this.at(low, x)) * (place - low)
  }

  pluck(x: number, force: number, wide = 0.035): void {
    for (let line = 0; line < 5; line++)
      for (let i = 1; i < POINTS - 1; i++) this.v[line]![i]! += force * Math.exp(-(((i / (POINTS - 1) - x) / wide) ** 2)) * (0.75 + line * 0.1)
  }

  private step(pulls: readonly Pull[]): void {
    for (let line = 0; line < 5; line++) {
      const y = this.y[line]!
      const v = this.v[line]!
      for (let i = 1; i < POINTS - 1; i++) v[i] = (v[i]! + 0.23 * (y[i - 1]! + y[i + 1]! - 2 * y[i]!) - 0.0012 * y[i]!) * 0.988
      for (const { x, height, force } of pulls) {
        const own = line - 2
        const near = Math.max(0, 1 - Math.abs(height - own) / 5) * force
        if (near <= 0) continue
        // The hand draws every line towards itself, the nearest the most.
        const goal = Math.max(-1.5, Math.min(1.5, (height - own) * 0.62)) * near
        const middle = x * (POINTS - 1)
        const reach = POINTS * 0.075
        for (let i = Math.max(1, Math.floor(middle - 3 * reach)); i < Math.min(POINTS - 1, middle + 3 * reach); i++) {
          const hold = Math.exp(-(((i - middle) / reach) ** 2)) * 0.06
          v[i] = v[i]! * (1 - hold) + (goal - y[i]!) * hold * 0.5
        }
      }
      for (let i = 1; i < POINTS - 1; i++) y[i] = y[i]! + v[i]!
    }
  }

  /**
   * What is drawn keeps the lines in order, as a staff must be to be read. It is
   * the smallest correction that leaves every space open (isotonic regression).
   */
  private untangle(): void {
    const slack = 1 - NEAREST
    const mean: number[] = []
    const count: number[] = []
    for (let i = 0; i < POINTS; i++) {
      mean.length = count.length = 0
      for (let line = 0; line < 5; line++) {
        mean.push(this.y[line]![i]! + line * slack)
        count.push(1)
        while (mean.length > 1 && mean.at(-2)! > mean.at(-1)!) {
          const [m, c] = [mean.pop()!, count.pop()!]
          const last = mean.length - 1
          mean[last] = (mean[last]! * count[last]! + m * c) / (count[last]! + c)
          count[last]! += c
        }
      }
      let line = 0
      for (let k = 0; k < mean.length; k++) for (let c = 0; c < count[k]!; c++, line++) this.shown[line]![i] = mean[k]! - line * slack
    }
  }
}
