/**
 * Somebody who suddenly wants it faster, which is where this page went quiet.
 * Everything is simulated. What blur does to the camera is in films.ts.
 *
 *   node bench/hurry.ts             practice, seeds 1 to 150
 *   node bench/hurry.ts --publish   other seeds, and writes docs/evaluation/hurry.json
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { BEGINNER, timing } from '../src/gestures/podium.ts'
import { perform, type Part, type Webcam } from '../src/ghost/conducting.ts'
import type { Random } from '../src/ghost/random.ts'
import { conduct, listen, type Film } from './listen.ts'
import { quantile } from './score.ts'

const publish = process.argv.includes('--publish')
const FIRST = publish ? 40_001 : 1
const N = publish ? 400 : 150
const seeds = Array.from({ length: N }, (_, i) => FIRST + i)

const EASY = 11
const FAST = 32
/** Eleven easy beats and then faster, at once or over six beats. The gesture shrinks with the tempo as much as each person wants. */
const HURRY = (r: Random): Part[] => {
  const [bpm, size, factor, shrink, over] = [r.between(70, 100), r.between(0.12, 0.3), r.between(1.3, 2.1), r.between(0, 1), r.pick([1, 6])]
  const pace = Array.from({ length: EASY + FAST }, (_, i) => factor ** Math.min(1, Math.max(0, (i - EASY + 1) / over)))
  return [{ do: 'rest', seconds: 1.5 }, { do: 'beats', bpm: pace.map((p) => bpm * p), size: pace.map((p) => size * p ** -shrink * Math.exp(r.bell() * 0.12)) }]
}

const cameras: Record<string, Webcam> = { '30': { fps: 30 }, '14': { fps: 14 } }
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
const round = (v: number, digits: number) => Number(v.toFixed(digits))
const DECIBELS = 30
const options = timing(BEGINNER)

/** The real detector in front of a filmed hand: the same films in every run. */
const films = (JSON.parse(readFileSync(new URL('../tests/fast-hand.fixture.json', import.meta.url), 'utf8')) as Film[]).map((film) => {
  const { lost, misnamed, orphan, played, longest_gap } = conduct(film, options)
  return {
    bpm: Math.round(60 / film.period), size: film.size, shutter_ms: Math.round(film.shutter * 1000),
    lost: round(lost, 2), misnamed: round(misnamed, 2), nobody_conducts: round(orphan, 2), beats_played: round(played, 2), longest_gap_s: round(longest_gap, 2),
  }
})

const report = {
  conductors: publish ? 'new' : 'practice', first_seed: FIRST, performances: N, fast_beats: FAST,
  cameras: Object.fromEntries(Object.entries(cameras).map(([name, set]) => {
    const played: number[] = [], stopped: number[] = [], silence: number[] = [], louder: number[] = []
    for (const seed of seeds) {
      const p = perform(seed, HURRY, set)
      const { sounded, waits, levels } = listen(p, options)
      const [from, to] = [p.strokes[EASY]!.to, p.strokes.at(-1)!.to]
      const notes = sounded.filter((t) => t > from && t < to + options.lead)
      const at = [from, ...notes, to]
      played.push(Math.min(1, notes.length / (FAST - 1)))
      stopped.push(waits.reduce((sum, w) => sum + Math.max(0, Math.min(w.to, to) - Math.max(w.from, from)), 0) / (to - from))
      silence.push(Math.max(...at.slice(1).map((t, i) => t - at[i]!)))
      const level = (a: number, b: number) => mean(levels.filter((l) => l.time > a && l.time < b).map((l) => l.level))
      louder.push((level(to - 4, to) - level(from - 4, from)) * DECIBELS)
    }
    return [name, {
      beats_played: round(mean(played), 3), time_stopped: round(mean(stopped), 3),
      players_who_lose_a_tenth: round(played.filter((s) => s < 0.9).length / N, 3),
      longest_gap_s: round(quantile(silence, 0.9), 2), volume_db: { p10: round(quantile(louder, 0.1), 1), median: round(quantile(louder, 0.5), 1) },
    }]
  })),
  films,
}
console.log(JSON.stringify(report, null, 1))
if (publish) writeFileSync(new URL('../../docs/evaluation/hurry.json', import.meta.url), JSON.stringify(report, null, 1) + '\n')
