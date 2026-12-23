import { describe, expect, it } from 'vitest'
import bank from '../src/audio/bank.json' with { type: 'json' }
import { ODE, SECTIONS, Stand } from '../src/score/score.ts'

const id = (name: string) => SECTIONS.indexOf(name as never)

describe('the score', () => {
  it('has the theme twice, 24 bars each time', () => {
    expect(ODE.beats).toBe(48 * 4)
    const opening = (from: number) => ODE.tune.filter((n) => n[0] >= from).slice(0, 7).map((n) => n[2])
    expect(opening(0)).toEqual(opening(96))
  })

  it('fills every bar of the tune, without holes', () => {
    let at = 0
    for (const [beat, length] of ODE.tune) {
      expect(beat).toBeCloseTo(at)
      at = beat + length
    }
    expect(at).toBe(ODE.beats)
  })

  it('has a recording near every note', () => {
    for (const section of ODE.sections)
      for (const part of section.instruments) {
        const have = (bank as Record<string, { midi: number }[]>)[part.id]!.map((b) => b.midi)
        for (const [, , midi] of [...part.written, ...part.early])
          expect(Math.min(...have.map((h) => Math.abs(h - midi)))).toBeLessThanOrEqual(part.id === 'horn' ? 7 : 4)
      }
  })
})

describe('who plays', () => {
  it('begins with the low strings alone, as Beethoven wrote it', () => {
    expect(new Set(new Stand().between(0, 32).map((p) => p.section))).toEqual(new Set([id('low')]))
  })

  it('brings each section in by itself when its time comes', () => {
    const stand = new Stand()
    for (const [i, section] of ODE.sections.entries()) {
      expect(stand.awake(i, section.entry + 1)).toBe(true)
      if (section.entry) expect(stand.awake(i, section.entry - 1)).toBe(false)
    }
  })

  it('brings a called section in on the next beat, never before', () => {
    const stand = new Stand()
    stand.call(id('brass'), 9.4)
    expect(stand.between(9.4, 10).filter((p) => p.section === id('brass'))).toEqual([])
    expect(stand.between(10, 12).filter((p) => p.section === id('brass')).length).toBeGreaterThan(0)
  })

  it('never plays the early and the written part together', () => {
    const stand = new Stand()
    stand.call(id('winds'), 0)
    stand.call(id('violins'), 0)
    const seen = new Map<string, number>()
    for (const p of stand.between(0, ODE.beats)) {
      const key = `${p.instrument} ${p.note.join(' ')}`
      seen.set(key, (seen.get(key) ?? 0) + 1)
    }
    expect([...seen.values()].every((n) => n === 1)).toBe(true)
  })

  it('stops a section that is sent to rest, and lets it come back', () => {
    const stand = new Stand()
    stand.rest(id('low'))
    expect(stand.between(0, 8)).toEqual([])
    stand.call(id('low'), 8)
    expect(stand.between(8, 12).length).toBeGreaterThan(0)
  })

  it('gives the same notes however the time is cut', () => {
    const whole = new Stand().between(0, 100)
    const stand = new Stand()
    const pieces = Array.from({ length: 731 }, (_, i) => stand.between((i / 731) * 100, ((i + 1) / 731) * 100)).flat()
    const sort = (p: typeof whole) => p.map((q) => JSON.stringify(q)).sort()
    expect(sort(pieces)).toEqual(sort(whole))
  })
})
