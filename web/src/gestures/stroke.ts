import { OneEuro } from './one-euro.ts'

/**
 * Reads the up and down of the baton hand.
 *
 * A beat lands at the lowest point, and that is only known once the hand is
 * going up again: always late. But the hand gives notice. It has to rise, turn
 * and fall before it lands, so `fall` arrives well before `beat`.
 */
export interface StrokeOptions {
  /** Smoothing at rest, in hertz, and how much it opens with speed. */
  minCutoff: number
  beta: number
  /** Share of a usual stroke that counts as falling, and as coming back up. */
  down: number
  up: number
  /** Smallest movement that is not a tremor, as a share of the picture. */
  least: number
  /** Seconds after which the usual stroke is half forgotten: a sudden piano must be seen. */
  forget: number
  /** Two beats cannot be closer than this, in seconds. */
  apart: number
}

export const STROKE: StrokeOptions = { minCutoff: 7, beta: 25, down: 0.25, up: 0.1, least: 0.03, forget: 0.7, apart: 0.24 }

export type StrokeEvent =
  /** The hand began to rise from stillness. */
  | { type: 'rise'; from: number }
  /** It turned at `top` and is coming down. `rise` is how far it went up. */
  | { type: 'fall'; from: number; top: number; rise: number }
  /** It landed at `ictus`, after a stroke of this size that came down in `fell` seconds. */
  | { type: 'beat'; ictus: number; size: number; fell: number }

interface Point { time: number; height: number; smooth?: number }

/**
 * How a hand falls: share of the way down after 0, 10, 20… % of the time.
 * It is the median of 924 falls of three real conductors (Abbado, Bernstein
 * and Dudamel), so the landing can be foreseen while the hand is in the air.
 */
const FALL = [0, 0.04, 0.13, 0.265, 0.415, 0.57, 0.705, 0.823, 0.916, 0.977, 1]

export class StrokeReader {
  private readonly options: StrokeOptions
  private readonly smooth: OneEuro
  private recent: Point[] = []
  private low: Point | null = null
  private top: Point = { time: 0, height: -Infinity }
  private falling = false
  private rising = false
  private usual: number
  private usualAt = 0
  private lastBeat = -Infinity
  private start = 0
  private noise = 0.004
  /** Height after smoothing. */
  height = 0

  constructor(options: StrokeOptions = STROKE) {
    this.options = options
    this.smooth = new OneEuro(options.minCutoff, options.beta)
    this.usual = options.least * 3
  }

  /** Height grows upwards. At most one event per frame. */
  next(time: number, height: number): StrokeEvent | null {
    this.recent.push({ time, height })
    while (this.recent.length && time - this.recent[0]!.time > 0.8) this.recent.shift()
    const h = (this.height = this.recent.at(-1)!.smooth = this.smooth.next(time, height))
    this.listenToNoise()
    return this.falling ? this.whileFalling(time, h) : this.whileRising(time, h)
  }

  /** While the hand falls: when it will land, and how much of the way is done. */
  landing(now: number): { ictus: number; done: number } | null {
    if (!this.falling) return null
    const done = (this.top.height - this.height) / Math.max(1e-6, this.top.height - this.start)
    if (done < 0.2) return null
    if (done >= 0.99) return { ictus: now, done: 1 }
    const i = FALL.findIndex((share) => share > done)
    const part = (i - 1 + (done - FALL[i - 1]!) / (FALL[i]! - FALL[i - 1]!)) / 10
    return { ictus: this.top.time + (now - this.top.time) / part, done }
  }

  /** The hand is where it was a moment ago, give or take the little that a hand moves while it waits. */
  resting(time: number): boolean {
    return this.isStill(time, 0.18)
  }

  reset(): void {
    this.smooth.reset()
    this.recent = []
    this.top = { time: 0, height: -Infinity }
    this.low = null
    this.falling = this.rising = false
  }

  private whileRising(time: number, h: number): StrokeEvent | null {
    // A resting hand drifts. The rise starts when it leaves the place where it rested.
    // At the top of a slow stroke it also stops for an instant, so up there it takes longer to believe it.
    const high = this.low !== null && h - this.low.height > Math.max(this.options.least * 0.5, 0.3 * this.expected(time))
    if (!this.low || this.isStill(time, high ? 0.45 : 0.18)) {
      this.rising = false
      this.low = { time, height: h }
      this.top = { time, height: h }
      return null
    }
    if (!this.rising && h < this.low.height) this.low = { time, height: h }
    if (h > this.top.height) this.top = { time, height: h }
    const rise = this.top.height - this.low!.height
    // A long way up needs a clear way down: a hand that arrives and settles is not falling.
    if (this.top.height - h > Math.max(this.bar(time, this.options.down), this.options.down * 0.75 * rise)) {
      const event: StrokeEvent = { type: 'fall', from: this.low!.time, top: this.top.time, rise }
      this.start = this.low!.height
      this.falling = true
      this.rising = false
      this.low = { time, height: h }
      return event
    }
    if (!this.rising && h - this.low!.height > this.bar(time, this.options.up)) {
      this.rising = true
      return { type: 'rise', from: this.low!.time }
    }
    return null
  }

  private whileFalling(time: number, h: number): StrokeEvent | null {
    // It landed and stayed there: a held note. Nothing will go up to confirm it.
    const still = this.isStill(time, 0.18)
    if (h < this.low!.height) {
      this.low = { time, height: h }
      if (!still) return null
    }
    if (!still && h - this.low!.height < Math.max(this.shake(), this.options.up * this.expected(time))) return null
    const size = this.top.height - this.low!.height
    const ictus = still ? this.arrival(size) : this.vertex(this.low!.time)
    const fell = ictus - this.top.time
    this.falling = false
    this.rising = !still
    this.top = { time, height: h }
    this.low = { time: ictus, height: this.low!.height }
    if (ictus - this.lastBeat < this.options.apart) return null
    this.usual = Math.max(this.options.least, this.expected(time) + (size - this.expected(time)) * 0.5)
    this.usualAt = time
    this.lastBeat = ictus
    return { type: 'beat', ictus, size, fell }
  }

  private isStill(time: number, seconds: number): boolean {
    if (!this.recent.length || time - this.recent[0]!.time < seconds) return false
    const last = this.recent.filter((p) => time - p.time <= seconds).map((p) => p.smooth!)
    return last.length >= 3 && Math.max(...last) - Math.min(...last) < this.shake()
  }

  /** The hand did not bounce, so the beat was when it got there and not the lowest point. */
  private arrival(size: number): number {
    const near = this.low!.height + Math.max(this.options.least * 0.3, size * 0.05)
    let first = this.recent.at(-1)!
    for (let i = this.recent.length - 1; i >= 0 && this.recent[i]!.smooth! <= near; i--) first = this.recent[i]!
    return first.time
  }

  /** The size a stroke usually has, fading while none arrives. */
  private expected(time: number): number {
    return this.usual * 0.5 ** (Math.max(0, time - this.usualAt) / this.options.forget)
  }

  private bar(time: number, share: number): number {
    return Math.max(this.tremble() * (share === this.options.down ? 0.8 : 0.6), share * this.expected(time))
  }

  /** The smallest movement worth believing. A clean picture lets small gestures through, a noisy one does not. */
  private tremble(): number {
    return Math.max(this.options.least * 0.4, Math.min(this.options.least * 2, this.noise * 7))
  }

  /** How far a hand that does not move can seem to go. Few pictures per stroke also look like noise, so it has a limit. */
  private shake(): number {
    return Math.max(this.options.least * 0.35, Math.min(this.options.least, this.noise * 3))
  }

  /**
   * How much the picture shakes by itself. Fourth differences cancel the
   * movement of the arm, which is smooth, and leave what is not.
   */
  private listenToNoise(): void {
    const h = this.recent.map((p) => p.height)
    if (h.length < 8) return
    const jumps: number[] = []
    for (let i = 4; i < h.length; i++) jumps.push(Math.abs(h[i]! - 4 * h[i - 1]! + 6 * h[i - 2]! - 4 * h[i - 3]! + h[i - 4]!))
    jumps.sort((a, b) => a - b)
    this.noise += (jumps[jumps.length >> 1]! / 5.64 - this.noise) * 0.1
  }

  /**
   * The smoothed low point is late, and frames are 33 ms apart. A parabola
   * through the raw points around it gives the moment between frames.
   */
  private vertex(around: number): number {
    let lowest: Point | null = null
    for (const p of this.recent)
      if (p.time > around - 0.16 && p.time <= around + 0.02 && (!lowest || p.height < lowest.height)) lowest = p
    if (!lowest) return around
    const centre = lowest.time
    const near = this.recent.filter((p) => Math.abs(p.time - centre) < this.reach())
    const bottom = near.length >= 4 ? parabola(near, centre) : null
    return bottom === null ? centre : centre + Math.max(-0.04, Math.min(0.04, bottom))
  }

  /** Wide enough for five pictures, whatever the camera gives. */
  private reach(): number {
    const first = this.recent[0]!
    const step = (this.recent.at(-1)!.time - first.time) / Math.max(1, this.recent.length - 1)
    return Math.min(0.14, Math.max(0.075, step * 2.2))
  }
}

/** Least squares parabola; the time of its lowest point relative to `centre`. */
function parabola(points: Point[], centre: number): number | null {
  let s0 = 0, s1 = 0, s2 = 0, s3 = 0, s4 = 0, y0 = 0, y1 = 0, y2 = 0
  for (const p of points) {
    const t = p.time - centre
    const h = p.height
    s0++; s1 += t; s2 += t * t; s3 += t ** 3; s4 += t ** 4
    y0 += h; y1 += h * t; y2 += h * t * t
  }
  const det = s4 * (s2 * s0 - s1 * s1) - s3 * (s3 * s0 - s1 * s2) + s2 * (s3 * s1 - s2 * s2)
  if (Math.abs(det) < 1e-18) return null
  const a = (y2 * (s2 * s0 - s1 * s1) - s3 * (y1 * s0 - y0 * s1) + s2 * (y1 * s1 - y0 * s2)) / det
  const b = (s4 * (y1 * s0 - y0 * s1) - y2 * (s3 * s0 - s1 * s2) + s2 * (s3 * y0 - s2 * y1)) / det
  return a > 1e-6 ? -b / (2 * a) : null
}
