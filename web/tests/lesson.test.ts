import { describe, expect, it } from 'vitest'
import { FirstLesson, type Step } from '../src/lesson.ts'
import { pose } from '../src/stage/teacher.ts'
import { lesson, obedient, type Doing } from './pupil.ts'

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1)

describe('the first lesson', () => {
  it('teaches six gestures to somebody who does what it says, in less than half a minute', () => {
    for (const seed of SEEDS) {
      const { said, first, end, steps } = lesson(seed, 40, obedient)
      expect(said.filter((w) => w !== 'well' && w !== 'holding').slice(0, 8)).toEqual(['showCamera', 'bounceCamera', 'faster', 'bigger', 'stillCamera', 'closeCamera', 'closeNow', 'ready'])
      expect(first, 'the first note').toBeLessThan(6)
      expect(steps.faster, 'the hand already carries the music').toBeLessThan(11)
      expect(end).toBeLessThan(30)
    }
  })

  it('teaches the keys what keys can do', () => {
    for (const seed of SEEDS) {
      let louder = false
      const { said, coach } = lesson(seed, 14, (step, before) => { louder ||= step === 'bigger'; return obedient(step, before) }, 'keys')
      expect(said.filter((w) => w !== 'well')).toEqual(['bounceKeys', 'faster', 'biggerKeys'])
      expect([louder, coach.teaching]).toEqual([true, true])
    }
  })

  // Each of these does everything except the gesture that is asked.
  const without: [Step, (step: Step | null, before: Doing) => Doing][] = [
    ['show', () => ({ period: 0.7, size: 0, hidden: true })],
    ['bounce', (step, before) => (step === 'show' ? obedient(step, before) : { period: 0.7, size: 0 })],
    ['faster', (step, before) => (step === 'faster' ? before : obedient(step, before))],
    // To stop and go on at the same speed is not to go faster.
    ['faster', (step, before) => ({ ...(step === 'faster' ? before : obedient(step, before)), pauses: step !== 'show' })],
    ['bigger', (step, before) => (step === 'bigger' ? before : obedient(step, before))],
    ['still', (step, before) => (step === 'still' ? before : obedient(step, before))],
    ['close', (step, before) => (step === 'close' ? { ...before, size: 0, other: 'open' } : obedient(step, before))],
  ]
  it.each(without)('does not go past "%s" until it is done', (stuck, act) => {
    for (const seed of SEEDS) {
      const { advice, end } = lesson(seed, 45, act)
      expect(end).toBeNull()
      expect(advice.at(-1)!.lesson!.step).toBe(stuck)
    }
  })

  // The tempo of the orchestra jumps when pictures are missing. Before asking the hand too, 46 of 200 went past.
  it('is hardly ever fooled by a camera that loses pictures', () => {
    let past = 0
    for (let seed = 1; seed <= 100; seed++) {
      const { advice } = lesson(seed, 40, (step, before) => ({ ...(step === 'faster' ? before : obedient(step, before)), pauses: step !== 'show', stalls: true }))
      if (!['bounce', 'faster'].includes(advice.at(-1)!.lesson!.step!)) past++
    }
    expect(past).toBeLessThanOrEqual(3)
  })

  it('waits for a hand that only crosses the picture', () => {
    const first = new FirstLesson()
    const at = (time: number, here: boolean) => first.next({ time, view: null, by: 'camera', baton: here ? { x: time / 3, y: 0.5, fist: 0 } : null, other: null })!
    for (let time = 0; time < 6; time += 1 / 30) expect(at(time, time % 2 < 0.4)).toMatchObject({ step: 'show', well: false })
    for (let time = 6; time < 6.6; time += 1 / 30) at(time, true)
    expect(at(6.7, true).well).toBe(true)
  })

  it('says it in another way to whoever tries and is not understood', () => {
    const sideways = lesson(2, 14, (step) => ({ period: 0.7, size: step === 'show' ? 0 : 0.2, sideways: true }))
    expect(sideways.advice.at(-1)).toMatchObject({ word: 'bounceCamera', line: 'sideways' })
    const nothing = lesson(2, 14, () => ({ period: 0.7, size: 0 }))
    expect(nothing.advice.at(-1)).toMatchObject({ word: 'bounceCamera', line: 'bounceHelpCamera' })
  })

  it('takes slower for an answer: what matters is that the music went with the hand', () => {
    const { steps } = lesson(3, 20, (step, before) => (step === 'faster' ? { ...before, period: before.period * 1.45 } : obedient(step, before)))
    expect(steps.bigger).toBeDefined()
  })

  it('can be skipped and seen again', () => {
    const { coach, views } = lesson(4, 3, obedient)
    const hands = { time: 4, view: views.at(-1)!, by: 'camera' as const, baton: { x: 0.6, y: 0.5, fist: 0 }, other: null }
    coach.teach(false)
    expect(coach.next(hands).lesson).toBeNull()
    coach.teach(true)
    expect(coach.next({ ...hands, time: 4.1 }).lesson).toMatchObject({ step: 'show', at: 0 })
  })
})

describe('the hand that shows', () => {
  it.each(['show', 'bounce', 'faster', 'slower', 'bigger', 'smaller', 'still', 'close'] as const)('moves without jumps: %s', (step) => {
    let before = pose(step, 1)
    for (let t = 1; t < 2.9; t += 1 / 120) {
      const now = pose(step, t)
      expect(now.lift).toBeGreaterThanOrEqual(0)
      expect(now.lift).toBeLessThanOrEqual(1)
      expect(Math.abs(now.lift * now.hop - before.lift * before.hop)).toBeLessThan(0.45)
      before = now
    }
  })
})
