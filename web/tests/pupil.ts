import { Coach, type Advice } from '../src/coach.ts'
import { Concert, type View } from '../src/concert.ts'
import { BEGINNER } from '../src/gestures/podium.ts'
import type { Hand } from '../src/gestures/types.ts'
import { Random } from '../src/ghost/random.ts'
import type { By, Step } from '../src/lesson.ts'
import { Lessons } from '../src/lessons.ts'
import { Paper } from './paper.ts'

/** What somebody does with their hands: how long a bounce takes, how large it is, and the other hand. */
export interface Doing { period: number; size: number; other?: 'open' | 'fist'; hidden?: boolean; sideways?: boolean; /** Stops for a moment every nine seconds, and goes on at the same speed. */ pauses?: boolean; /** A slow computer: now and then the camera loses a quarter of a second. */ stalls?: boolean }

const STILL: Doing = { period: 0.7, size: 0 }

/** Reads, thinks for a moment and does what the page asks. */
export const obedient = (step: Step | null, before: Doing): Doing => {
  switch (step) {
    case 'show': return STILL
    case 'bounce': return { period: 0.72, size: 0.16 }
    case 'faster': return { ...before, period: before.period / 1.4 }
    case 'slower': return { ...before, period: before.period * 1.4 }
    case 'bigger': return { ...before, size: before.size * 1.9 }
    case 'smaller': return { ...before, size: before.size / 1.9 }
    case 'still': return { ...before, size: 0 }
    case 'close': return { ...before, size: 0, other: before.other ? 'fist' : 'open' }
    case null: return { period: 0.6, size: 0.18, other: before.other }
  }
}

export interface Class { said: string[]; steps: Partial<Record<Step, number>>; first: number | null; end: number | null; views: View[]; advice: Advice[]; coach: Coach }

/**
 * A lesson with somebody in front of a camera, or with the space bar. What they
 * do goes through the same code as a real hand, with an ordinary webcam:
 * 30 pictures per second, uneven, with noise.
 */
export function lesson(seed: number, seconds: number, act: (step: Step | null, before: Doing, time: number) => Doing, by: By = 'camera', thinks = 1.1): Class {
  const random = new Random(seed)
  const paper = new Paper()
  const concert = new Concert(paper, (t) => t, () => null, BEGINNER)
  const coach = new Coach(new Lessons(), true)
  const out: Class = { said: [], steps: {}, first: null, end: null, views: [], advice: [], coach }
  let view: View | null = null
  let doing: Doing = { ...STILL, hidden: true }
  let next: { at: number; what: string } | null = null
  let asked = ''
  let phase = 0
  let size = 0
  let tapped = 0
  let step = 1 / 30
  for (let time = 0; time < seconds; time += step) {
    // A person changes the size of the movement along a bounce, not in an instant.
    const goal = doing.pauses && time % 9 > 6.6 ? 0 : doing.size
    size += (goal - size) * (goal ? 0.16 : 0.45)
    phase += (doing.stalls ? step : 1 / 30) / doing.period
    step = (1 / 30) * random.between(0.9, 1.1)
    if (doing.stalls && random.between(0, 1) < 0.04) step += 0.22
    if (goal === 0 && size < 0.004) phase = 0
    const up = Math.abs(Math.sin(phase * Math.PI)) * size
    const shake = () => random.bell() * 0.0025
    const hand = (x: number, fist: number): Hand => ({ x: x + shake(), y: 0.62 - (doing.sideways ? 0 : up) + shake(), fist })
    const baton = doing.hidden || by === 'keys' ? null : { ...hand(0.62, 0), x: 0.62 + (doing.sideways ? up * 1.5 : 0) + shake() }
    const other = doing.other ? { x: 0.3, y: 0.5, fist: doing.other === 'fist' ? 1 : 0 } : null
    if (by === 'keys' && doing.size && Math.floor(phase) > tapped) concert.tap(time)
    tapped = Math.floor(phase)
    concert.adjust(0.09)
    view = concert.step({ time, baton, other })
    const said = coach.next({ time, view, by, baton, other }, by === 'camera' ? { light: 0.5, span: 0.25 } : undefined)
    out.views.push(view)
    out.advice.push(said)
    if (said.word && out.said.at(-1) !== said.word) out.said.push(said.word)
    if (out.first === null && paper.notes.length) out.first = time
    if (said.lesson?.step) out.steps[said.lesson.step] ??= time
    if (said.lesson && !said.lesson.step) out.end ??= time
    // They look at the page, and when it asks for something new they do it a little later.
    const what = `${said.lesson?.step} ${said.word === 'closeNow'}`
    if (!said.lesson?.well && what !== asked) {
      asked = what
      next = { at: time + thinks, what }
    }
    if (next && time >= next.at) {
      doing = act(said.lesson?.step ?? null, doing, time)
      next = null
    }
  }
  return out
}
