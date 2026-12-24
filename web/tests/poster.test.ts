import { describe, expect, it } from 'vitest'
import type { Journey } from '../src/concert.ts'
import { TUNE } from '../src/stage/notation.ts'
import { beatsPerMinute, labels, timing } from '../src/stage/poster.ts'

const journey = (times: number[], step = 1): Journey => ({ moments: times.map((time, i) => ({ beat: i * step, time, level: 0.5 })), holds: [], calls: [] })
const width = (text: string) => text.length * 10

describe('the score somebody takes home', () => {
  it('joins the names that would touch, and keeps the others apart', () => {
    expect(labels([{ x: 300, text: 'Maderas' }, { x: 40, text: 'Violines' }, { x: 60, text: 'Metales' }], width, 900)).toEqual([
      { x: 40, text: 'Violines, metales' }, { x: 300, text: 'Maderas' },
    ])
  })

  it('never writes past the end of the line, even if that brings two names together', () => {
    const out = labels([{ x: 700, text: 'Violines' }, { x: 880, text: 'Cuerdas graves' }], width, 900)
    expect(out).toHaveLength(1)
    expect(out[0]!.x + width(out[0]!.text)).toBeLessThanOrEqual(900)
  })

  it('leaves the low note free', () => {
    const [name] = labels([{ x: 600, text: 'Timbales' }], width, 900, [640])
    expect(name!.x + width(name!.text)).toBeLessThanOrEqual(640)
    expect(labels([{ x: 700, text: 'Timbales' }], width, 900, [640])).toEqual([{ x: 700, text: 'Timbales' }])
  })

  it('puts notes as far apart as they sounded, and a very long hold leaves room for the rest', () => {
    const steady = timing(journey([0, 0.5, 1, 1.5, 2]))
    expect(steady(3) - steady(2)).toBeCloseTo(0.5)
    const slower = timing(journey([0, 0.5, 1, 1.7, 2.2, 2.7]))
    expect(slower(3) - slower(2)).toBeCloseTo(0.7)
    const held = timing(journey([0, 0.5, 1, 61, 61.5, 62]))
    expect(held(3) - held(2)).toBeLessThan(2)
    expect(held(4) - held(3)).toBeCloseTo(0.5)
  })

  it('counts quarter notes also when somebody beats half notes', () => {
    expect(beatsPerMinute(journey([0, 0.75, 1.5], 2).moments)).toEqual([160, 160])
  })

  it('can point every stem up, because the tune stays under the middle line', () => {
    expect(Math.max(...TUNE.map((n) => n.place))).toBeLessThan(4)
  })
})
