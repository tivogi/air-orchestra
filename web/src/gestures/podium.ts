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
  /** The beat sounds this many seconds after the hand lands. */
  lead: number
  /** Seconds the music goes on by itself when the hand is out of sight. */
  coast: number
  /** Beats the music goes on by itself when the hand moves and no stroke is understood. */
  forgives: number
}

/** How somebody moves with respect to the sound they want. */
export interface Manner {
  /** Seconds between the landing of the hand and the sound this person expects. */
  expects: number
  /** The beat is decided this long before the landing. Below zero, only once the hand has been seen to land. */
  early: number
  coast: number
  forgives?: number
}

/**
 * People move before the sound they want: about 50 ms when they never conducted
 * and 150 ms when they do it for a living (Lee, Wolf and Borchers, CHI 2005).
 * Those 100 ms are enough to wait and see where a trained hand lands, and its
 * strokes are too subtle to be foreseen.
 */
export const VISITOR: Manner = { expects: 0.05, early: 0.05, coast: 2 }
export const CONDUCTOR: Manner = { expects: 0.15, early: -0.05, coast: 2 }
/**
 * Somebody who never did this. A stroke that is late, too small or crooked does
 * not stop the orchestra while the hand keeps moving. A still hand does.
 */
export const BEGINNER: Manner = { ...VISITOR, forgives: 2 }

/** What a computer with a webcam usually needs from a movement to the sound that was prepared for it. */
export const WEBCAM = 0.16

export function timing(manner: Manner, ahead = WEBCAM): PodiumOptions {
  return { ahead, lead: Math.max(manner.expects, ahead - manner.early), coast: manner.coast, forgives: manner.forgives ?? 0 }
}

export type Mood = 'waiting' | 'preparing' | 'playing' | 'holding' | 'silent'

/** Score from beat `from` to beat `to`, to be heard between two moments. */
export interface Slice { from: number; to: number; start: number; end: number }

/** Just short of a beat: where the music waits. */
const BRINK = 0.02
/** Smallest rise that starts the music, as a share of the picture. Scratching an ear is not an upbeat. */
const FIRST = 0.05
/** Nobody takes longer than this to give an upbeat, in seconds. */
const SLOWEST = 2.5
/** Share of the usual stroke that ends a hold. Hands also move, a little, while they sustain a chord. */
const CLEAR = 1 / 3
/**
 * How much to believe a landing that is only foreseen. Up to `near` of a beat
 * from the clock, the clock is right; further than that, the hand has changed
 * its mind. `sure` makes that easier as the fall goes on, and `least` is what
 * the hand always counts for.
 */
export const TRUST = { near: 0.2, sure: 0.08, soft: 0.04, least: 0.2, early: 0.1 }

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
  private backAt: number | null = null
  /** The last landing happened while the hand was out of sight. */
  private unseen = false
  /** The hand moves, whether or not a stroke is understood. */
  private restless = false
  /** Beats that went by without a stroke since the last one. */
  private forgiven = 0
  /** Size of the strokes this person is making. */
  private usual = 0
  mood: Mood = 'waiting'

  constructor(options: PodiumOptions = timing(VISITOR), tempo: TempoOptions = TEMPO) {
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
    if (event.type === 'fall') return this.fall(event.from, event.top, event.rise)
    this.land(event)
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

  /** The hand is there to be followed, or not. When it comes back it gets one beat to fall. */
  seen(time: number, visible: boolean): void {
    if (!visible) {
      // Seen for an instant, and moving: still the same hand conducting behind the blur.
      if (this.lostAt === null || (this.backAt !== null && this.restless)) this.lostAt = time
      // The hand was coming down, so it lands out of sight. Its beat may have sounded already, a little early.
      if (this.promise !== null || this.soundedAt - this.options.lead - this.lastIctus > 0.5 * this.period) this.unseen = true
      this.backAt = null
    } else if (this.lostAt !== null) {
      this.backAt ??= time
      if (time - this.backAt > 1.2 * this.period) this.lostAt = this.backAt = null
    }
  }

  /** The hand is moving, or resting. Only whoever forgives needs to know. */
  moves(restless: boolean): void {
    this.restless = restless
  }

  /** Decides the sound until `now + ahead`. */
  advance(now: number): Slice[] {
    const horizon = now + this.options.ahead
    const slices: Slice[] = []
    if (this.decided < now - 0.5) this.decided = now // the page was asleep
    if (this.mood === 'waiting' || this.mood === 'silent' || (this.mood === 'preparing' && this.promise === null)) {
      this.decided = Math.max(this.decided, now)
      return slices
    }
    while (this.decided < horizon - 1e-6) {
      const next = Math.floor(this.position + BRINK / 2) + 1
      const at = this.when(next, now)
      if (at !== null && at <= horizon) {
        const end = Math.max(at, this.decided, this.decided + ((next - this.position) * this.period) / 3)
        slices.push({ from: this.position, to: next, start: this.decided, end })
        this.position = next
        this.decided = end
        this.forgiven = this.promise === null ? this.forgiven + 1 : 0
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
  private when(next: number, now: number): number | null {
    if (this.promise !== null && next >= this.promised) return this.promise + this.options.lead
    const alone = this.lostAt !== null && now - this.lostAt < this.options.coast && this.mood !== 'holding'
    const forgives = this.restless && this.mood === 'playing' && this.forgiven < this.options.forgives
    return alone || forgives ? Math.max(this.turn(), this.decided) : null
  }

  /** When the next beat would come if nothing changed. */
  private turn(): number {
    return Math.max(this.clock.expects(this.clock.last) + this.options.lead, this.soundedAt + this.period)
  }

  private fall(from: number, top: number, rise: number): void {
    if (this.mood !== 'playing') {
      if (this.mood === 'holding' ? rise < CLEAR * this.usual : rise < FIRST || top - from > SLOWEST) return
      // An upbeat: the way up says how long a beat is.
      const period = this.sane((top - from) / this.lift)
      this.upbeat = { from }
      this.promise = from + period
      this.promised = this.nextBeat()
      if (this.mood !== 'holding') this.mood = 'preparing'
      this.clock.start(from, period)
      return
    }
    // A landing that nobody saw is not the start of this stroke: the beat that sounded for it is.
    const last = this.unseen ? this.soundedAt - this.options.lead : this.lastIctus
    const byHand = last + (top - last) / this.lift
    if (byHand - last < 0.55 * this.period) return // too soon: a rebound, not a beat
    if (this.late(byHand)) return
    this.promise = this.settle(byHand, 1)
    this.promised = this.nextBeat()
  }

  /** The hand is still in the air and its landing is clearer than a moment ago. */
  foresee(ictus: number, done: number): void {
    if (this.promise === null || done < TRUST.early) return
    if (this.upbeat) {
      const share = Math.min(0.9, (done - TRUST.early) * 1.8)
      this.promise += (ictus - this.promise) * share
      this.clock.start(this.upbeat.from, this.sane(this.promise - this.upbeat.from))
    } else {
      this.promise = this.settle(ictus, done)
    }
  }

  /** This stroke is the one of a beat that already went by without it. */
  private late(ictus: number): boolean {
    return this.options.forgives > 0 && this.forgiven > 0 && ictus + this.options.lead - this.soundedAt < 0.5 * this.period
  }

  /** Close to the clock, believe the clock. Far from it, the hand has changed its mind. */
  private settle(byHand: number, done: number): number {
    const byClock = this.clock.expects(this.clock.last)
    const gap = Math.abs(byHand - byClock) / this.period
    const changed = 1 / (1 + Math.exp((TRUST.near - TRUST.sure * done - gap) / TRUST.soft))
    return byClock + (byHand - byClock) * Math.max(TRUST.least, changed)
  }

  private sane(period: number): number {
    return Math.min(1.5, Math.max(0.3, period))
  }

  private land({ ictus, size, fell }: StrokeEvent & { type: 'beat' }): void {
    const clear = this.mood !== 'holding' || size >= CLEAR * this.usual
    if (clear) this.usual = this.usual ? this.usual + (size - this.usual) * 0.4 : size
    // It landed while the camera was blind, or sooner than foreseen: play it now.
    if (this.promise !== null) this.promise = Math.min(this.promise, ictus)
    // It landed without notice, long after the last note: the fall was missed, not the beat.
    else if (this.mood === 'playing' || (this.mood === 'holding' && clear)) {
      if (ictus - this.soundedAt > 0.55 * this.period) {
        this.promise = ictus
        this.promised = this.nextBeat()
      }
    }
    // The hand waited up there before falling: the first note is where it lands, and half a beat is what it took.
    else if (size >= FIRST) {
      this.clock.start(ictus, this.sane(fell * 2))
      this.promise = ictus
      this.promised = this.nextBeat()
    }
    if (this.upbeat) {
      this.clock.start(ictus, ictus - this.upbeat.from)
      this.upbeat = null
    } else if (this.mood === 'playing' || this.mood === 'holding') {
      this.clock.hear(ictus)
    }
    this.lastIctus = ictus
    this.unseen = false
    this.forgiven = 0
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
