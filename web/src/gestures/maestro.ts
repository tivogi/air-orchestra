import { Dynamics } from './dynamics.ts'
import { FIST_AT } from './hand-shape.ts'
import { Podium, VISITOR, timing, type Mood, type PodiumOptions, type Slice } from './podium.ts'
import { StrokeReader } from './stroke.ts'
import type { Frame, GestureEvent } from './types.ts'

/** Says which section a hand points at, or null. The screen knows where they are. */
export type Seats = (x: number, y: number) => number | null

/** A closed hand must stay closed, and a pointing hand must stay there, to count. */
const FIST_FOR = 0.12
const POINT_FOR = 0.22
/** Blur hides a fast hand for up to four pictures. After that it is the same hand, still on its way. */
const BLINK = 0.2

export interface Heard {
  slices: Slice[]
  events: GestureEvent[]
  mood: Mood
  /** 0 very soft, 1 very loud. */
  level: number
}

/**
 * From hands to music, one picture at a time. The camera, the mouse and the
 * recorded tests all come through here, so what is measured is what is played.
 */
export class Maestro {
  private readonly reader = new StrokeReader()
  private readonly podium: Podium
  private readonly dynamics = new Dynamics()
  private readonly seats: Seats
  private lift: { from: number; top: number } | null = null
  private visible = false
  private seenAt = -Infinity
  /** The hand went to touch something and has not beaten time since. */
  private wasAway = false
  private fistSince: number | null = null
  private fistDone = false
  private pointing: { section: number; since: number; done: boolean } | null = null

  constructor(seats: Seats = () => null, options: PodiumOptions = timing(VISITOR)) {
    this.seats = seats
    this.podium = new Podium(options)
  }

  get beat(): number {
    return this.podium.beat
  }

  get period(): number {
    return this.podium.period
  }

  tune(options: Partial<PodiumOptions>): void {
    this.podium.tune(options)
  }

  nudge(amount: number): void {
    this.dynamics.nudge(amount)
  }

  /** A beat from the keyboard. */
  tap(time: number): void {
    this.podium.tap(time)
  }

  cut(time: number): GestureEvent {
    this.podium.cut()
    return { type: 'cut', time }
  }

  private mood: Mood = 'waiting'

  step(frame: Frame): Heard {
    const { time, baton, other, away = false, taken = false } = frame
    const events: GestureEvent[] = []
    const before = this.mood
    if (taken) this.reader.reset()
    if ((baton !== null) !== this.visible) {
      if (this.visible) events.push({ type: 'hand_lost', time })
      else if (time > 0) events.push({ type: 'hand_back', time })
      // Points from long before the gap would look like a jump of the hand.
      if (baton && time - this.seenAt > BLINK) this.reader.reset()
      this.visible = baton !== null
    }
    if (baton) this.seenAt = time
    this.podium.seen(time, baton !== null && !away)
    if (baton) this.readBaton(time, 1 - baton.y, away, events)
    this.podium.moves(baton !== null && !away && !this.reader.resting(time))
    this.readOther(time, other, events)

    const slices = this.podium.advance(time)
    const mood = (this.mood = this.podium.mood)
    if (mood !== before) {
      if (mood === 'preparing') events.push({ type: 'upbeat', time })
      if (mood === 'holding') events.push({ type: 'hold', time })
      if (before === 'holding' && mood === 'playing') events.push({ type: 'release', time })
    }
    return { slices, events, mood, level: this.dynamics.level(time) }
  }

  private readBaton(time: number, height: number, away: boolean, events: GestureEvent[]): void {
    const event = this.reader.next(time, height)
    if (event) {
      if (event.type === 'fall') this.lift = event
      if (event.type === 'beat') {
        if (this.lift) this.podium.learn(this.lift.from, this.lift.top, event.ictus)
        this.lift = null
        events.push({ type: 'beat', time, ictus: event.ictus, size: event.size })
      }
      if (!away) this.podium.stroke(event)
      if (event.type === 'beat') {
        // The first stroke after touching something started down there: its size says nothing about loud or soft.
        if (!away && !this.wasAway) this.dynamics.stroke(event.size, this.podium.period)
        this.wasAway = false
      }
    }
    if (away) {
      this.wasAway = true
      return
    }
    const landing = this.reader.landing(time)
    if (landing) this.podium.foresee(landing.ictus, landing.done)
  }

  private readOther(time: number, hand: Frame['other'], events: GestureEvent[]): void {
    if (!hand) {
      this.fistSince = this.pointing = null
      this.fistDone = false
      return
    }
    if (hand.fist >= FIST_AT) {
      this.fistSince ??= time
      if (!this.fistDone && time - this.fistSince >= FIST_FOR) {
        this.fistDone = true
        if (this.podium.mood === 'playing' || this.podium.mood === 'holding') events.push(this.cut(time))
      }
      return
    }
    // One uncertain picture does not open the hand, and a clearly open one does.
    if (hand.fist < FIST_AT * 0.5) {
      this.fistSince = null
      this.fistDone = false
    }
    const section = this.seats(hand.x, hand.y)
    if (section === null) this.pointing = null
    else if (this.pointing?.section !== section) this.pointing = { section, since: time, done: false }
    else if (!this.pointing.done && time - this.pointing.since >= POINT_FOR) {
      this.pointing.done = true
      events.push({ type: 'cue', time, section })
    }
  }
}
