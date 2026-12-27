/**
 * Keeps the beat of the person and says when the next one will fall.
 *
 * A Kalman filter over three things: when the last beat was, how far apart
 * beats are, and whether they are getting further apart. The third one is what
 * lets it slow down with somebody instead of arriving early at every beat.
 */
export interface TempoOptions {
  /** How badly a beat is measured, in seconds. */
  measure: number
  /** How much each beat of a person wanders, as a share of the beat. */
  hand: number
  /** How suddenly the tempo and its trend change from one beat to the next, as a share. */
  drift: number
  bend: number
  /** Share of a trend that survives each beat: nobody slows down for ever. */
  keep: number
  /** A beat further than this share of a period from the expected one is odd. */
  gate: number
  slowest: number
  fastest: number
}

export const TEMPO: TempoOptions = {
  measure: 0.012, hand: 0.02, drift: 0.02, bend: 0.012, keep: 0.85, gate: 0.3, slowest: 36, fastest: 208,
}

type Row = [number, number, number]

export class BeatClock {
  private readonly options: TempoOptions
  private state: Row
  private spread: [Row, Row, Row] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
  private heard = 0
  private odd: number | null = null
  private lastMiss = 0

  constructor(period = 0.6, options: TempoOptions = TEMPO) {
    this.options = options
    this.state = [0, period, 0]
  }

  get period(): number {
    return this.state[1]
  }

  get last(): number {
    return this.state[0]
  }

  /** Beats heard since the last start. */
  get count(): number {
    return this.heard
  }

  /** Starts at this beat with this tempo: what an upbeat says. */
  start(time: number, period: number): void {
    this.lock(time, this.sane(period), 1)
    this.spread[1]![1] = (0.12 * period) ** 2
  }

  hear(time: number): void {
    const { gate, measure, hand } = this.options
    const [at, period] = this.state
    const wait = time - at
    if (this.heard === 0) return this.lock(time, period, 1)
    // Two gaps in a row that are equal to each other and not to ours are a new tempo. Without this, somebody who
    // suddenly beats twice as fast looks like somebody who beats well and adds a stroke in the middle.
    if (this.odd !== null) {
      const [one, two] = [this.odd - at, time - this.odd]
      if (one > 0 && one < 0.8 * period && Math.abs(one - two) < 0.2 * two && two === this.sane(two)) return this.lock(time, wait / 2, 2)
    }
    const beats = Math.max(1, Math.round(wait / this.step()))
    const next = this.after(beats)
    const miss = (time - next.state[0]) / period
    // Two misses to the same side are a change of tempo and not a slip.
    const reach = Math.sign(miss) === Math.sign(this.lastMiss) && Math.abs(this.lastMiss) > 0.06 ? gate * 1.6 : gate
    if (beats > 4 || Math.abs(miss) > reach) {
      const before = this.odd
      this.odd = time
      const gap = before === null ? wait : time - before
      if ((before !== null || this.heard === 1) && gap === this.sane(gap)) this.lock(time, gap, 2)
      return
    }
    this.odd = null
    this.lastMiss = miss
    const noise = measure ** 2 + (hand * period) ** 2
    const total = next.spread[0][0] + noise
    const gain = next.spread.map((row) => row[0] / total) as Row
    const surprise = time - next.state[0]
    this.state = next.state.map((value, i) => value + gain[i]! * surprise) as Row
    this.state[1] = this.sane(this.state[1])
    this.spread = next.spread.map((row, i) => row.map((value, j) => value - gain[i]! * next.spread[0][j]!)) as [Row, Row, Row]
    this.heard++
  }

  /** The first beat expected after `time`. */
  expects(time: number): number {
    for (let beats = 1; beats <= 8; beats++) {
      const at = this.after(beats).state[0]
      if (at > time) return at
    }
    return time + this.period
  }

  private step(): number {
    return Math.max(this.state[1] * 0.6, this.state[1] + this.state[2] * this.options.keep)
  }

  private after(beats: number): { state: Row; spread: [Row, Row, Row] } {
    const { drift, bend, keep } = this.options
    let [at, period, trend] = this.state
    let p = this.spread
    for (let i = 0; i < beats; i++) {
      // at' = at + period', period' = period + trend', trend' = keep * trend
      const move: [Row, Row, Row] = [[1, 1, keep], [0, 1, keep], [0, 0, keep]]
      trend *= keep
      period = Math.max(period * 0.6, period + trend)
      at += period
      p = around(move, p)
      const a = (drift * period) ** 2
      const b = (bend * period) ** 2
      p[0][0] += a + b; p[0][1] += a + b; p[1][0] += a + b; p[1][1] += a + b
      p[0][2] += b; p[2][0] += b; p[1][2] += b; p[2][1] += b; p[2][2] += b
    }
    return { state: [at, period, trend], spread: p }
  }

  private sane(period: number): number {
    return Math.min(60 / this.options.slowest, Math.max(60 / this.options.fastest, period))
  }

  private lock(time: number, period: number, heard: number): void {
    const noise = this.options.measure ** 2 + (this.options.hand * period) ** 2
    this.state = [time, period, 0]
    this.spread = [[noise, noise, 0], [noise, noise + (0.04 * period) ** 2, 0], [0, 0, (0.02 * period) ** 2]]
    this.heard = heard
    this.odd = null
    this.lastMiss = 0
  }
}

/** m · p · mᵀ */
function around(m: [Row, Row, Row], p: [Row, Row, Row]): [Row, Row, Row] {
  const half = m.map((row) => [0, 1, 2].map((j) => row[0] * p[0][j]! + row[1] * p[1][j]! + row[2] * p[2][j]!))
  return half.map((row) => m.map((other) => row[0]! * other[0] + row[1]! * other[1] + row[2]! * other[2])) as [Row, Row, Row]
}
