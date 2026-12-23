import { Band, type Instruments } from './audio/band.ts'
import { Maestro, type Seats } from './gestures/maestro.ts'
import { VISITOR, type Mood, type PodiumOptions } from './gestures/podium.ts'
import type { Frame, GestureEvent } from './gestures/types.ts'
import { ODE, Stand, type Score } from './score/score.ts'

/** The last chord starts here. The next stroke, or a fist, lets it go. */
const GOODBYE = 2
/** Seconds of silence before the room claps. */
const BREATH = 1.1
/** A chord nobody is holding does not last for ever. */
const ABANDONED = 5

export interface Moment { beat: number; time: number; level: number }

/** What somebody did with the piece. The poster is drawn from this. */
export interface Journey {
  moments: Moment[]
  holds: { beat: number; seconds: number }[]
  calls: { beat: number; section: number }[]
}

export interface View {
  beat: number
  period: number
  level: number
  mood: Mood
  /** 'playing' until the last chord is released, then the silence, then the applause. */
  act: 'playing' | 'silence' | 'applause'
  awake: boolean[]
  /** Which sections started a note in this step. */
  struck: boolean[]
  events: GestureEvent[]
}

export interface Hall extends Instruments {
  level(value: number): void
  feature(section: string | null): void
  clap(): void
}

/** One performance, from the first upbeat to the applause. Knows nothing about cameras or drawing. */
export class Concert {
  readonly journey: Journey = { moments: [], holds: [], calls: [] }
  private readonly score: Score
  private readonly hall: Hall
  private readonly band: Band
  private readonly stand: Stand
  private readonly maestro: Maestro
  private readonly at: (time: number) => number
  private act: View['act'] = 'playing'
  private doneAt = 0
  private heldAt: number | null = null
  private lostAt: number | null = null
  private front: { section: number; until: number } | null = null

  constructor(hall: Hall, at: (time: number) => number, seats: Seats = () => null, options: PodiumOptions = VISITOR, score: Score = ODE) {
    this.score = score
    this.hall = hall
    this.at = at
    this.stand = new Stand(score)
    this.band = new Band(hall, score.sections.map((s) => s.id))
    this.maestro = new Maestro(seats, options)
  }

  step(frame: Frame): View {
    const { time } = frame
    const heard = this.maestro.step(frame)
    const struck = this.score.sections.map(() => false)
    const last = this.score.beats - GOODBYE
    if (this.act === 'playing') {
      for (const slice of heard.slices) {
        const players = this.stand.between(slice.from, Math.min(slice.to, last + 0.5))
        for (const p of players) struck[p.section] = true
        this.band.play(slice, players, this.at)
        if (Number.isInteger(slice.to) && slice.to > slice.from) this.journey.moments.push({ beat: slice.to, time: slice.end, level: heard.level })
      }
      this.hall.level(heard.level)
      this.listen(heard.events, time)
      const held = this.maestro.beat >= last
      if (held && (this.maestro.beat >= last + 1 || heard.events.some((e) => e.type === 'cut'))) this.finish(time)
      if (held && this.heldAt !== null && time - this.heldAt > 8) this.finish(time)
    } else if (this.act === 'silence' && time - this.doneAt > BREATH) {
      this.act = 'applause'
      this.hall.clap()
    }
    if (this.front && time > this.front.until) {
      this.front = null
      this.hall.feature(null)
    }
    return {
      beat: this.maestro.beat,
      period: this.maestro.period,
      level: heard.level,
      mood: heard.mood,
      act: this.act,
      awake: this.score.sections.map((_, i) => this.stand.awake(i, this.maestro.beat)),
      struck,
      events: heard.events,
    }
  }

  /** Points at a section. If it was sleeping it comes in; if it was playing it steps forward. */
  cue(section: number, time: number): void {
    const beat = this.maestro.beat
    if (!this.stand.awake(section, beat)) {
      this.stand.call(section, beat)
      this.journey.calls.push({ beat: Math.max(0, Math.ceil(beat)), section })
      return
    }
    this.front = { section, until: time + Math.max(3, 6 * this.maestro.period) }
    this.hall.feature(this.score.sections[section]!.id)
  }

  /** The switches of the page: in if it was out, out if it was in. */
  toggle(section: number, time: number): boolean {
    if (this.stand.awake(section, this.maestro.beat)) {
      this.stand.rest(section)
      this.band.rest(section, this.at(time))
      return false
    }
    this.cue(section, time)
    return true
  }

  tap(time: number): void {
    this.maestro.tap(time)
  }

  /**
   * `path` is how long a movement takes to become sound, in seconds. Sound must
   * be decided at least that long before it is heard.
   */
  adjust(path: number, lead: number): void {
    const ahead = Math.max(0.06, Math.min(0.24, path + 0.02))
    this.maestro.tune({ ahead, lead: Math.max(lead, ahead - 0.03) })
  }

  nudge(amount: number): void {
    this.maestro.nudge(amount)
  }

  cut(time: number): void {
    if (this.act !== 'playing') return
    this.maestro.cut(time)
    this.band.cut(this.at(time))
    if (this.maestro.beat >= this.score.beats - GOODBYE) this.finish(time)
  }

  private listen(events: GestureEvent[], time: number): void {
    for (const event of events) {
      if (event.type === 'cut') this.band.cut(this.at(time))
      if (event.type === 'cue') this.cue(event.section, time)
      if (event.type === 'hold') this.heldAt = time
      if (event.type === 'release' && this.heldAt !== null) {
        const seconds = time - this.heldAt
        if (seconds > 0.6) this.journey.holds.push({ beat: Math.floor(this.maestro.beat), seconds })
        this.heldAt = null
      }
      if (event.type === 'hand_lost') this.lostAt = time
      if (event.type === 'hand_back') this.lostAt = null
    }
    if (this.lostAt !== null && time - this.lostAt > ABANDONED) {
      this.lostAt = null
      this.maestro.cut(time)
      this.band.cut(this.at(time))
    }
  }

  private finish(time: number): void {
    this.band.cut(this.at(time))
    this.act = 'silence'
    this.doneAt = time
  }
}
