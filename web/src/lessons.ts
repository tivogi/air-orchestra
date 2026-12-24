import type { View } from './concert.ts'
import type { Word } from './words.ts'

/** How somebody is conducting now. It decides the words, because nobody with a keyboard can raise a hand. */
export type By = 'camera' | 'mouse' | 'finger' | 'keys'

type Topic = 'bigger' | 'still' | 'call' | 'cut'
/** The beat from which each lesson is worth telling. */
const FROM: Record<Topic, number> = { bigger: 5, still: 17, call: 30, cut: 64 }
const SAID: Record<Topic, Partial<Record<By, Word>>> = {
  bigger: { camera: 'bigger', mouse: 'bigger', finger: 'bigger', keys: 'biggerKeys' },
  still: { camera: 'still', mouse: 'stillMouse', finger: 'stillFinger', keys: 'stillKeys' },
  call: { camera: 'callCamera', mouse: 'callMouse', finger: 'callFinger', keys: 'callKeys' },
  cut: { camera: 'fist', keys: 'cutKeys' },
}
const START: Record<By, Word> = { camera: 'startCamera', mouse: 'startMouse', finger: 'startFinger', keys: 'startKeys' }
/** Seconds a lesson stays, unless it is learnt before. */
const STAYS = 8
/** A lesson that was not learnt comes back after this many beats, once. */
const AGAIN = 28
/** Seconds without seeing anybody before it is worth talking about the light. */
const PATIENCE = 6

/** One thing at a time, when it can be used. What somebody already did is not explained. */
export class Lessons {
  private readonly learnt = new Set<Topic>()
  private readonly from = { ...FROM }
  private readonly times: Record<Topic, number> = { bigger: 0, still: 0, call: 0, cut: 0 }
  private now: { topic: Topic; since: number } | null = null
  private quiet = 0
  private softest = 1
  private loudest = 0
  private started: number | null = null
  private handAt: number | null = null

  /** A new performance. What was learnt stays learnt. */
  again(): void {
    this.now = this.started = this.handAt = null
    this.softest = 1
    this.loudest = 0
  }

  learn(topic: Topic): void {
    this.learnt.add(topic)
    if (this.now?.topic === topic) this.now = null
  }

  /** What to say. `view` is null until the first hand arrives. */
  next(time: number, view: View | null, by: By, hand: boolean, watching = false): Word | null {
    this.started ??= time
    if (hand) this.handAt = time
    if (by === 'camera' && !watching && !hand) {
      if (this.handAt !== null && time - this.handAt > 1.2) return 'lost'
      if (this.handAt === null) return time - this.started > PATIENCE ? 'dark' : 'startCamera'
    }
    if (!view) return watching ? null : START[by]
    if (view.act !== 'playing') return null
    if (view.mood === 'waiting' || view.mood === 'preparing') return watching ? null : START[by]
    if (view.mood === 'silent') {
      this.learn('cut')
      return 'silent'
    }
    if (view.mood === 'holding') {
      this.learn('still')
      return 'holding'
    }
    if (watching) return null
    this.softest = Math.min(this.softest, view.level)
    this.loudest = Math.max(this.loudest, view.level)
    if (this.loudest - this.softest > 0.35) this.learn('bigger')
    return this.lesson(time, view.beat, by)
  }

  private lesson(time: number, beat: number, by: By): Word | null {
    if (this.now && time - this.now.since > STAYS) {
      this.from[this.now.topic] = beat + AGAIN
      this.now = null
      this.quiet = time + 2
    }
    if (!this.now && time > this.quiet) {
      // What was never told goes before what has to be told again.
      const order = (Object.keys(FROM) as Topic[]).sort((a, b) => this.times[a] - this.times[b])
      const topic = order.find((t) => !this.learnt.has(t) && beat >= this.from[t] && this.times[t] < 2 && SAID[t][by])
      if (topic) {
        this.times[topic]++
        this.now = { topic, since: time }
      }
    }
    return this.now ? SAID[this.now.topic][by] ?? null : null
  }
}
