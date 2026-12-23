import type { StrokeEvent } from './stroke.ts'
import { BeatClock, TEMPO, type TempoOptions } from './tempo.ts'

/**
 * The orchestra's side of the bargain.
 *
 * Musicians do not play when a clock says so: they play when the hand comes
 * down. The clock only says how fast to get there. So the score crosses a beat
 * when a fall promises it, and waits, holding the note, when the hand is still.
 * A detected beat corrects the music. It never makes the score jump.
 */
export interface PodiumOptions {
  /** Sound is decided this many seconds before it is heard. */
  ahead: number
  /**
   * People move before the sound they want: about 50 ms when they never
   * conducted and 150 ms when they do it for a living (Lee, Wolf and Borchers,
   * CHI 2005). Playing exactly on the gesture would feel rushed.
   */
  lead: number
  /** Seconds the music goes on by itself when the camera loses the hand. */
  coast: number
}

export const VISITOR: PodiumOptions = { ahead: 0.08, lead: 0.05, coast: 2 }
export const CONDUCTOR: PodiumOptions = { ahead: 0.08, lead: 0.15, coast: 2 }

export type Mood = 'waiting' | 'preparing' | 'playing' | 'holding' | 'silent'

/** Score from beat `from` to beat `to`, to be heard between two moments. */
export interface Slice { from: number; to: number; start: number; end: number }

/** Just short of a beat: where the music waits. */
const BRINK = 0.02

export class Podium {
  private options: PodiumOptions
  private readonly clock: BeatClock
  /** Share of a stroke spent going up. Each person has their own. */
  private lift = 0.5
  private lastIctus = -Infinity
  private promise: number | null = null
  private promised = 0
  private soundedAt = -Infinity
  private upbeat: { from: number } | null = null
  private tappedAt: number | null = null
  private position = -BRINK
  private decided = 0
  private lostAt: number | null = null
  mood: Mood = 'waiting'

  constructor(options: PodiumOptions = VISITOR, tempo: TempoOptions = TEMPO) {
    this.options = options
    this.clock = new BeatClock(0.6, tempo)
  }

  /** The path from the hand to the ear was measured again. */
  tune(options: Partial<PodiumOptions>): void {
    this.options = { ...this.options, ...options }
  }

  get period(): number {
    return this.clock.period
  }

  get beat(): number {
    return this.position
  }

  stroke(event: StrokeEvent): void {
    if (event.type === 'rise') {
      if (this.mood === 'waiting' || this.mood === 'silent') this.mood = 'preparing'
      return
    }
    if (event.type === 'fall') return this.fall(event.from, event.top)
    this.land(event.ictus)
  }

  /**
   * A beat given with a key instead of a hand. The first one is the upbeat:
   * two are needed before anything sounds, because one says nothing about tempo.
   */
  tap(time: number): void {
    if (this.mood === 'waiting' || this.mood === 'silent') {
      this.mood = 'preparing'
      this.tappedAt = time
      return
    }
    if (this.mood === 'preparing' && this.tappedAt !== null) this.clock.start(time, this.sane(time - this.tappedAt))
    else this.clock.hear(time)
    this.tappedAt = null
    this.lastIctus = time
    this.promise = time
    this.promised = this.nextBeat()
  }

  /** The hand cut the sound. The next upbeat starts again from this place. */
  cut(): void {
    this.mood = 'silent'
    this.promise = this.upbeat = this.tappedAt = null
    this.position = Math.ceil(this.position) - BRINK
  }

  /** The camera sees the hand, or not. */
  seen(time: number, visible: boolean): void {
    if (visible) this.lostAt = null
    else this.lostAt ??= time
  }

  /** Decides the sound until `now + ahead`. `travel` is how much the hand is moving, 0 if it rests. */
  advance(now: number, travel: number): Slice[] {
    const horizon = now + this.options.ahead
    const slices: Slice[] = []
    if (this.decided < now - 0.5) this.decided = now // the page was asleep
    if (this.mood === 'waiting' || this.mood === 'silent' || (this.mood === 'preparing' && this.promise === null)) {
      this.decided = Math.max(this.decided, now)
      return slices
    }
    while (this.decided < horizon - 1e-6) {
      const next = Math.floor(this.position + BRINK / 2) + 1
      const at = this.when(next, now, travel)
      if (at !== null && at <= horizon) {
        const end = Math.max(at, this.decided, this.decided + ((next - this.position) * this.period) / 3)
        slices.push({ from: this.position, to: next, start: this.decided, end })
        this.position = next
        this.decided = end
        this.promise = null
        this.soundedAt = end
        this.mood = 'playing'
      } else {
        // On the way to the next beat, never over it.
        const due = this.turn()
        const goal = at ?? Math.max(due, this.decided + 0.01)
        const step = horizon - this.decided
        const share = at === null && goal <= this.decided + 0.011 ? 1 : Math.min(1, step / Math.max(step, goal - this.decided))
        const to = Math.max(this.position, Math.min(next - BRINK, this.position + (next - this.position) * share))
        slices.push({ from: this.position, to, start: this.decided, end: horizon })
        this.position = to
        this.decided = horizon
        if (at === null && horizon > due + 0.12 * this.period) this.mood = 'holding'
      }
    }
    return slices
  }

  /** When beat `next` should sound, or null while there is no reason to play it. */
  private when(next: number, now: number, travel: number): number | null {
    if (this.promise !== null && next >= this.promised) return this.promise + this.options.lead
    const turn = this.turn()
    if (this.lostAt !== null) return now - this.lostAt < this.options.coast && this.mood !== 'holding' ? Math.max(turn, this.decided) : null
    // A moving hand whose fall was not seen gets some patience, and then the benefit of the doubt.
    if (travel > 0 && this.mood === 'playing' && now > turn + 0.45 * this.period) return this.decided
    return null
  }

  /** When the next beat would come if nothing changed. */
  private turn(): number {
    return Math.max(this.clock.expects(this.clock.last) + this.options.lead, this.soundedAt + this.period)
  }

  private fall(from: number, top: number): void {
    if (this.mood !== 'playing') {
      // An upbeat: the way up says how long a beat is.
      const period = this.sane((top - from) / this.lift)
      this.upbeat = { from }
      this.promise = from + period
      this.promised = this.nextBeat()
      if (this.mood !== 'holding') this.mood = 'preparing'
      this.clock.start(from, period)
      return
    }
    const byHand = this.lastIctus + (top - this.lastIctus) / this.lift
    if (byHand - this.lastIctus < 0.55 * this.period) return // too soon: a rebound, not a beat
    this.promise = this.settle(byHand, 1)
    this.promised = this.nextBeat()
  }

  /** The hand is still in the air and its landing is clearer than a moment ago. */
  foresee(ictus: number, done: number): void {
    if (this.promise === null || done < 0.35) return
    if (this.upbeat) {
      const share = Math.min(0.9, (done - 0.35) * 1.8)
      this.promise += (ictus - this.promise) * share
      this.clock.start(this.upbeat.from, this.sane(this.promise - this.upbeat.from))
    } else {
      this.promise = this.settle(ictus, done)
    }
  }

  /** Close to the clock, believe the clock. Far from it, the hand has changed its mind. */
  private settle(byHand: number, done: number): number {
    const byClock = this.clock.expects(this.clock.last)
    const gap = Math.abs(byHand - byClock) / this.period
    const changed = 1 / (1 + Math.exp((0.2 - 0.08 * done - gap) / 0.04))
    return byClock + (byHand - byClock) * Math.max(0.12, changed)
  }

  private sane(period: number): number {
    return Math.min(1.5, Math.max(0.3, period))
  }

  private land(ictus: number): void {
    // It landed while the camera was blind, or sooner than foreseen: play it now.
    if (this.promise !== null) this.promise = Math.min(this.promise, ictus)
    // It landed without notice, long after the last note: the fall was missed, not the beat.
    else if (this.mood === 'playing' || this.mood === 'holding') {
      if (ictus - this.soundedAt > 0.55 * this.period) {
        this.promise = ictus
        this.promised = this.nextBeat()
      }
    }
    if (this.upbeat) {
      this.clock.start(ictus, ictus - this.upbeat.from)
      this.upbeat = null
    } else if (this.mood === 'playing' || this.mood === 'holding') {
      this.clock.hear(ictus)
    }
    this.lastIctus = ictus
  }

  /** The beat a new fall is about: the one coming, or the one that just sounded a little early. */
  private nextBeat(): number {
    return Math.floor(this.position + BRINK / 2) + 1
  }

  /** Learns what share of the stroke this person spends going up. */
  learn(from: number, top: number, ictus: number): void {
    const share = (top - from) / (ictus - from)
    if (share > 0.25 && share < 0.75) this.lift += (share - this.lift) * 0.25
  }
}
