/**
 * The two ways of following, with people who never did this: `VISITOR`, to the
 * letter, and `BEGINNER`, which forgives. Everything is simulated.
 *
 *   node bench/beginners.ts             practice, seeds 1 to 200
 *   node bench/beginners.ts --publish   other seeds, and writes docs/evaluation/beginners.json
 */
import { writeFileSync } from 'node:fs'
import { BEGINNER, VISITOR, timing, type Manner } from '../src/gestures/podium.ts'
import { perform } from '../src/ghost/conducting.ts'
import { listen } from './listen.ts'
import { CLUMSY, CLUMSY_BEATS, SCENES } from './scenes.ts'
import { quantile, share } from './score.ts'

const publish = process.argv.includes('--publish')
const FIRST = publish ? 30_001 : 1
const N = publish ? 400 : 200
const seeds = Array.from({ length: N }, (_, i) => FIRST + i)
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
const round = (v: number, digits: number) => Number(v.toFixed(digits))

function follow(manner: Manner) {
  const options = timing(manner)
  const stops: number[] = [], stopped: number[] = [], off: number[] = [], uneven: number[] = [], extra: number[] = []
  let [waited, again, exact] = [0, 0, 0]
  for (const seed of seeds) {
    const p = perform(seed, CLUMSY)
    const { sounded, waits } = listen(p, options)
    const notes = sounded.filter((t) => t !== undefined)
    // From the first beat to the last one before the stop, they never stop moving.
    const [from, to] = [p.strokes[1]!.to, p.strokes[CLUMSY_BEATS - 1]!.to]
    const inside = waits.filter((w) => w.from > from && w.from < to)
    stops.push(inside.length / ((to - from) / 60))
    stopped.push(inside.reduce((sum, w) => sum + Math.min(w.to, to) - w.from, 0) / (to - from))
    const during = notes.filter((t) => t > from && t < to + options.lead + 0.1)
    off.push(Math.abs(during.length - CLUMSY_BEATS + 1))
    const gaps = during.slice(1).map((t, i) => t - during[i]!)
    // How different each gap is from the one before: what the ear hears as stumbling.
    uneven.push(quantile(gaps.slice(1).map((gap, i) => Math.abs(gap / gaps[i]! - 1)), 0.5))
    const stop = p.holds.at(-1)!
    extra.push(notes.filter((t) => t > stop.from + options.lead + 0.15 && t < stop.to).length)
    if (!notes.some((t) => t > stop.from + 2 && t < stop.to)) waited++
    if (notes.some((t) => t > stop.to)) again++
    // What it costs: with a clean hand, forgiving may add a note where the hand stopped.
    const clean = perform(seed, SCENES.hold!)
    if (listen(clean, options).sounded.filter((t) => t !== undefined).length === clean.strokes.length) exact++
  }
  return {
    stops_per_minute: round(mean(stops), 1), time_stopped: round(mean(stopped), 3), beats_off: round(mean(off), 1), uneven: round(mean(uneven), 3),
    notes_after_stopping: { mean: round(mean(extra), 2), most: Math.max(...extra) },
    waits: share(waited, N), starts_again: share(again, N), exact_with_a_clean_hand: share(exact, N),
  }
}

const report = { conductors: publish ? 'new' : 'practice', first_seed: FIRST, performances: N, beats: CLUMSY_BEATS, to_the_letter: follow(VISITOR), forgiving: follow(BEGINNER) }
console.log(JSON.stringify(report, null, 1))
if (publish) writeFileSync(new URL('../../docs/evaluation/beginners.json', import.meta.url), JSON.stringify(report, null, 1) + '\n')
