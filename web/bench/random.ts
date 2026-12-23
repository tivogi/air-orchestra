/** Seeded numbers, so that every run of the bench sees the same conductors. */
export class Random {
  private state: number
  constructor(seed: number) {
    this.state = (seed * 2654435761) >>> 0
  }
  unit(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0
    let t = this.state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  between(from: number, to: number): number {
    return from + (to - from) * this.unit()
  }
  bell(): number {
    return Math.sqrt(-2 * Math.log(1 - this.unit())) * Math.cos(2 * Math.PI * this.unit())
  }
  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.unit() * list.length)]!
  }
}
