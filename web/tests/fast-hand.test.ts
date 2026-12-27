import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { conduct, type Film } from '../bench/listen.ts'
import { BEGINNER, timing } from '../src/gestures/podium.ts'

/** What the real detector answered to a filmed hand, at four speeds, two sizes and two lights (`npm run films`). */
const films = JSON.parse(readFileSync(new URL('./fast-hand.fixture.json', import.meta.url), 'utf8')) as Film[]
const name = (f: Film) => `${Math.round(60 / f.period)} bpm, ${Math.round(f.size * 100)} % of the picture, shutter 1/${Math.round(1 / f.shutter)}`

describe('a filmed hand, however fast', () => {
  it('is a hard test: the detector loses it and gets its name wrong', () => {
    const all = films.map((f) => conduct(f, timing(BEGINNER)))
    expect(Math.max(...all.map((r) => r.lost))).toBeGreaterThan(0.15)
    expect(Math.max(...all.map((r) => r.misnamed))).toBeGreaterThan(0.4)
  })

  it.each(films.map((f) => [name(f), f] as const))('keeps the music going: %s', (_, film) => {
    const { played, orphan, longest_gap } = conduct(film, timing(BEGINNER))
    expect(orphan).toBe(0)
    expect(played).toBeGreaterThan(0.9)
    expect(longest_gap).toBeLessThan(Math.max(0.65, 2.2 * film.period))
  })
})
