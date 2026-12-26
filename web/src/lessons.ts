import type { View } from './concert.ts'
import type { By } from './lesson.ts'
import type { Word } from './words.ts'

type Topic = 'bigger' | 'still' | 'call' | 'cut'
/** The beat from which each thing is worth telling. */
const FROM: Record<Topic, number> = { bigger: 5, still: 17, call: 30, cut: 64 }
const SAID: Record<Topic, Partial<Record<By, Word>>> = {
  bigger: { camera: 'tipBigger', mouse: 'tipBigger', finger: 'tipBigger', keys: 'tipBiggerKeys' },
  still: { camera: 'tipStill', mouse: 'tipStill', finger: 'tipStill', keys: 'tipStillKeys' },
  call: { camera: 'callCamera', mouse: 'callMouse', finger: 'callFinger', keys: 'callKeys' },
  cut: { camera: 'tipClose', keys: 'tipCloseKeys' },
}
/** Seconds a tip stays, unless it is learnt before. */
const STAYS = 8
/** A tip that was not used comes back after this many beats, once. */
const AGAIN = 28

/** What nobody taught yet, one thing at a time, when it can be used. What somebody already did is not explained. */
export class Lessons {
  private readonly learnt = new Set<Topic>()
  private readonly from = { ...FROM }
  private readonly times: Record<Topic, number> = { bigger: 0, still: 0, call: 0, cut: 0 }
  private now: { topic: Topic; since: number } | null = null
  private quiet = 0
  private softest = 1
  private loudest = 0

  /** A new performance. What was learnt stays learnt. */
  again(): void {
    this.now = null
    this.softest = 1
    this.loudest = 0
  }

  learn(topic: Topic): void {
    this.learnt.add(topic)
    if (this.now?.topic === topic) this.now = null
  }

  /** The orchestra does something: what they did to get it is learnt. */
  watch(view: View): void {
    if (view.mood === 'silent') this.learn('cut')
    if (view.mood === 'holding') this.learn('still')
    if (view.mood !== 'playing') return
    this.softest = Math.min(this.softest, view.level)
    this.loudest = Math.max(this.loudest, view.level)
    if (this.loudest - this.softest > 0.35) this.learn('bigger')
  }

  next(time: number, beat: number, by: By): Word | null {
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
