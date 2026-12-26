import type { View } from './concert.ts'
import type { Hand } from './gestures/types.ts'

/** How somebody is conducting now. It decides the words, because nobody with a keyboard can raise a hand. */
export type By = 'camera' | 'mouse' | 'finger' | 'keys'

export type Step = 'show' | 'bounce' | 'faster' | 'slower' | 'bigger' | 'smaller' | 'still' | 'close'
type Topic = 'show' | 'bounce' | 'speed' | 'size' | 'still' | 'close'

/** Only what each hand can do: a mouse has no other hand to close, and keys have no hand to show. */
const TOPICS: Record<By, Topic[]> = {
  camera: ['show', 'bounce', 'speed', 'size', 'still', 'close'],
  mouse: ['show', 'bounce', 'speed', 'size', 'still'],
  finger: ['show', 'bounce', 'speed', 'size', 'still'],
  keys: ['bounce', 'speed', 'size', 'still', 'close'],
}

/** Strokes that prove that somebody understood, and not that they moved by chance. */
const BOUNCES = 5
/** How much the tempo has to change to be on purpose, and for how many beats. */
const CHANGE = 1.2
const STEADY = 2
/** Movements that say how fast the hand goes. The one in the middle counts, so a picture that the camera lost changes nothing. */
const PACE = 5
/** How much louder or softer is an answer, from 0 to 1. */
const LOUDER = 0.18
/** Seconds that they wait before it counts as waiting. */
const HELD = 0.9
const SEEN = 0.5
/** Seconds that the page says that it was right. */
const PRAISE = 0.8
/** Seconds without success before saying it in another way. */
const STUCK = 6
const GOODBYE = 4

/** Faster than this there is nowhere to go but slower, in seconds per beat. */
const QUICK = 0.38
const LOUD = 0.78

export interface Hands {
  time: number
  view: View | null
  by: By
  baton: Hand | null
  other: Hand | null
}

export interface Lesson {
  /** What is being taught, or null once it ended and only the goodbye is left. */
  step: Step | null
  /** Which one it is, from 0, and how many there are. */
  at: number
  of: number
  /** It was done just now. */
  well: boolean
  /** They have been trying for a while. */
  stuck: boolean
  /** Seconds since this step appeared. The drawing of the hand starts with it. */
  since: number
  /** They already started doing it. */
  begun: boolean
}

/**
 * The first lesson. Each step asks for one gesture and only the gesture moves
 * it on: it watches the same music that everybody hears, so nothing counts
 * unless the orchestra noticed.
 */
export class FirstLesson {
  over = false
  private readonly done = new Set<Topic>()
  private topic: Topic | null = null
  private step: Step = 'show'
  private from = 0
  private wellAt: number | null = null
  private byeAt: number | null = null
  private bounces = 0
  /** How things were when the step appeared. */
  private period = 0
  private level = 0
  private beat = 0
  private changed = 0
  /** How long each of the last movements took, and when the last one ended. */
  private paces: number[] = []
  private landedAt: number | null = null
  /** How long they took when the step appeared, or null until there are enough. */
  private pace: number | null = null
  private lastBeat = 0
  private heldAt: number | null = null
  private seenAt: number | null = null
  private closed = false

  /** Silence asked with a key, which no hand shows. */
  cut(): void {
    this.closed = true
  }

  next(hands: Hands): Lesson | null {
    if (this.over) return null
    const { time, view, by } = hands
    if (view && view.act !== 'playing') {
      this.over = true
      return null
    }
    const topics = TOPICS[by]
    if (this.wellAt !== null && time - this.wellAt < PRAISE) return this.tell(time, topics, true)
    this.wellAt = null
    const topic = topics.find((t) => !this.done.has(t)) ?? null
    if (!topic) {
      this.byeAt ??= time
      if (time - this.byeAt > GOODBYE) this.over = true
      return { step: null, at: topics.length, of: topics.length, well: false, stuck: false, since: time - this.byeAt, begun: false }
    }
    if (topic !== this.topic) this.start(topic, hands)
    if (this.answered(topic, hands)) {
      this.done.add(topic)
      this.wellAt = time
      return this.tell(time, topics, true)
    }
    return this.tell(time, topics, false)
  }

  private start(topic: Topic, { time, view }: Hands): void {
    this.topic = topic
    this.from = time
    this.bounces = 0
    this.changed = 0
    this.pace = this.middle()
    this.heldAt = this.seenAt = null
    this.closed = false
    this.period = view?.period ?? 0.6
    this.level = view?.level ?? 0.5
    this.beat = this.lastBeat = Math.floor(view?.beat ?? 0)
    this.step = topic === 'speed' ? ((this.pace ?? 1) < QUICK ? 'slower' : 'faster') : topic === 'size' ? (this.level > LOUD ? 'smaller' : 'bigger') : topic
  }

  private answered(topic: Topic, { time, view, by, baton }: Hands): boolean {
    const hand = by === 'keys' || baton !== null
    if (topic === 'show') {
      // A hand that crosses the picture is not showing itself.
      if (!baton) this.seenAt = null
      else this.seenAt ??= time
      return this.seenAt !== null && time - this.seenAt > SEEN
    }
    if (!view) return false
    const beat = Math.floor(view.beat + 0.03)
    const landed = by === 'keys' ? beat - this.lastBeat : view.events.filter((e) => e.type === 'beat').length
    this.lastBeat = beat
    if (landed > 0) this.bounces += by === 'keys' ? 1 : landed
    if (view.mood !== 'playing') this.landedAt = null
    else if (landed > 0) {
      if (this.landedAt !== null) this.paces = [...this.paces, time - this.landedAt].slice(-PACE)
      this.landedAt = time
    }
    switch (topic) {
      case 'bounce':
        return this.bounces >= BOUNCES && beat - this.beat >= BOUNCES - 1
      case 'speed': {
        const now = this.middle()
        // A wait or a slow camera can confuse the tempo for a moment, so the hand itself has to have changed too.
        if (this.pace === null) [this.pace, this.period] = [now, view.period]
        if (now === null || landed === 0) return false
        // Slower is also an answer to "faster": what matters is that the music went with the hand.
        const [hand, music] = [this.pace! / now, this.period / view.period]
        const both = (hand > CHANGE && music > CHANGE) || (hand < 1 / CHANGE && music < 1 / CHANGE)
        this.changed = view.mood === 'playing' && both ? this.changed + 1 : 0
        return this.changed >= STEADY
      }
      case 'size': {
        const change = (view.level - this.level) * (this.step === 'bigger' ? 1 : -1)
        // One press of an arrow is as clear as an answer can be.
        const enough = by === 'keys' ? 0.08 : LOUDER
        return view.mood === 'playing' && (change > enough || change < -1.4 * enough)
      }
      case 'still':
        if (view.mood !== 'holding' || !hand) this.heldAt = null
        else this.heldAt ??= time
        return this.heldAt !== null && time - this.heldAt > HELD
      case 'close':
        return this.closed || view.events.some((e) => e.type === 'cut')
    }
  }

  private middle(): number | null {
    return this.paces.length < PACE ? null : [...this.paces].sort((a, b) => a - b)[PACE >> 1]!
  }

  private tell(time: number, topics: Topic[], well: boolean): Lesson {
    const since = time - this.from
    return { step: this.step, at: Math.max(0, topics.indexOf(this.topic!)), of: topics.length, well, stuck: since > STUCK, since, begun: this.bounces > 0 }
  }
}
