import type { Hand } from './gestures/types.ts'

/** Why a hand is not being understood. The first four are about the picture, the other two about the movement. */
export type Trouble = 'dark' | 'near' | 'edge' | 'unseen' | 'sideways' | 'tiny'

export interface Look {
  time: number
  baton: Hand | null
  /** A stroke was understood just now. */
  beat: boolean
  /** The music goes on: whatever this hand does, it works. */
  playing: boolean
  /** Only a camera can lose a hand: a mouse that rests is not lost. */
  camera?: {
    /** Average light of the picture, from 0 to 1. */
    light: number
    /** Height of the hand, as a share of the picture. */
    span: number
  }
}

/** Seconds without a hand before talking about it: at the start, and once it was seen. */
const PATIENCE = 4
const GONE = 1.2
/** Darker than this, the light is the first suspect. */
const DARK = 0.16
/** A hand this large leaves no room for the other one. */
const NEAR = 0.6
const EDGE = 0.1
/** What the hand did in this many seconds, looked at ten times per second so that the noise of the picture does not count. */
const RECENT = 2.4
const LOOK = 0.1

/** Looks at the hand and says what to fix. It never touches the music. */
export class Lookout {
  private started: number | null = null
  private seenAt: number | null = null
  private last: Hand | null = null
  private span = 0
  private beatAt = -Infinity
  private path: { time: number; x: number; y: number }[] = []
  private sum = { x: 0, y: 0, n: 0, since: 0 }

  next(look: Look): Trouble | null {
    const { time, baton, camera } = look
    this.started ??= time
    if (look.beat) this.beatAt = time
    if (!baton) {
      this.path = []
      this.sum.n = 0
      return camera ? this.missing(time, camera.light) : null
    }
    this.seenAt = time
    this.last = baton
    if (camera) this.span = camera.span
    this.remember(time, baton)
    return look.playing || time - this.beatAt < RECENT ? null : this.clumsy(time)
  }

  private missing(time: number, light: number): Trouble | null {
    const wait = this.seenAt === null ? time - this.started! - PATIENCE : time - this.seenAt - GONE
    if (wait < 0) return null
    if (light < DARK) return 'dark'
    if (this.last === null) return 'unseen'
    if (this.span > NEAR) return 'near'
    const { x, y } = this.last
    return Math.min(x, y, 1 - x, 1 - y) < EDGE ? 'edge' : 'unseen'
  }

  private remember(time: number, { x, y }: Hand): void {
    if (!this.sum.n) this.sum.since = time
    this.sum.x += x
    this.sum.y += y
    this.sum.n++
    if (time - this.sum.since < LOOK) return
    this.path.push({ time, x: this.sum.x / this.sum.n, y: this.sum.y / this.sum.n })
    this.sum = { x: 0, y: 0, n: 0, since: time }
    while (time - this.path[0]!.time > RECENT) this.path.shift()
  }

  /** It moves, and it is not a stroke. */
  private clumsy(time: number): Trouble | null {
    if (this.path.length < 15 || time - this.path[0]!.time < RECENT * 0.8) return null
    const range = (v: number[]) => Math.max(...v) - Math.min(...v)
    const walk = (v: number[]) => v.slice(1).reduce((sum, value, i) => sum + Math.abs(value - v[i]!), 0)
    const [xs, ys] = [this.path.map((p) => p.x), this.path.map((p) => p.y)]
    const [wide, high] = [range(xs), range(ys)]
    // Once from side to side is only a hand that moved. Several times is somebody trying.
    if (wide > 0.1 && wide > 1.6 * high && walk(xs) > 2.5 * wide) return 'sideways'
    if (high > 0.012 && high < 0.07 && walk(ys) > 4 * high) return 'tiny'
    return null
  }
}
