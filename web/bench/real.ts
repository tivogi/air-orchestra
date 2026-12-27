import { existsSync, readFileSync } from 'node:fs'
import type { PodiumOptions } from '../src/gestures/podium.ts'
import { StrokeReader } from '../src/gestures/stroke.ts'
import { Random } from '../src/ghost/random.ts'
import { answer, listen, runOn } from './listen.ts'
import { quantile } from './score.ts'

/** The settings were chosen with the first three. The other two are only for the figures that are published. */
export const PRACTICE = ['Abbado', 'Bernstein', 'Dudamel']
export const CLOSED = ['Haitink', 'Mehta']

interface Run { who: string; fps: number; y: number[]; beats: number[] }

export function realRuns(who: string[]): Run[] | null {
  const path = new URL('../../data/cache/conductors.json', import.meta.url)
  if (!existsSync(path)) return null
  return (JSON.parse(readFileSync(path, 'utf8')) as Run[]).filter((r) => who.includes(r.who))
}

const DRAWS = 1000
const SHIFTS = 20

/**
 * The page listens to a real hand, picture by picture. Afterwards, with the
 * whole movement on the table, we look at where the hand really landed. A
 * landing counts when a note sounded there, once.
 *
 * "There" means at the distance that this player usually keeps: whoever is
 * always late by the same amount is not punished here, and the amount is
 * reported apart.
 */
export function followReal(runs: Run[], options: PodiumOptions) {
  const film = (r: Run) => ({ frames: r.y.map((y, i) => ({ time: i / r.fps, x: 0.6, y })), strokes: [], holds: [], end: r.y.length / r.fps })
  // The first landing is the upbeat that sets the orchestra going.
  const landings = runs.map((r) => r.beats.slice(1))
  const players = {
    ours: (r: Run) => listen(film(r), options).sounded.filter((t) => t !== undefined),
    answers: (r: Run) => answer(film(r), options),
    runs_on: (r: Run) => runOn(film(r), options),
  }
  return Object.fromEntries(Object.entries(players).map(([name, play]) => {
    const sounds = runs.map(play)
    const usual = quantile(runs.flatMap((_, i) => distances(landings[i]!, sounds[i]!, options.ahead, 0.3)), 0.5)
    const score = (near: number, played = sounds) => runs.map((_, i) => ({ hits: distances(landings[i]!, played[i]!, usual, near).length, landings: landings[i]!.length, notes: played[i]!.length }))
    const random = new Random(77)
    // The same notes, moved to a random place of the same recording.
    const lucky = Array.from({ length: SHIFTS }, () => score(0.12, sounds.map((s, i) => {
      const long = runs[i]!.y.length / runs[i]!.fps
      const by = random.between(0, long)
      return s.map((t) => (t + by) % long).sort((a, b) => a - b)
    }))).flat()
    const after = runs.flatMap((_, i) => distances(landings[i]!, sounds[i]!, usual, 0.12))
    const ms = (q: number) => Math.round(quantile(after, q) * 1000)
    return [name, { within_120: summary(score(0.12)), within_70: summary(score(0.07)), chance: summary(lucky), after_ms: { p10: ms(0.1), median: ms(0.5), p90: ms(0.9) } }]
  }))
}

type Count = { hits: number; landings: number; notes: number }

/** How long after each landing its note sounded, for the landings that have one. Each note is used once. */
function distances(landings: number[], notes: number[], centre: number, near: number): number[] {
  const out: number[] = []
  let k = 0
  for (const landing of landings) {
    while (k < notes.length && notes[k]! < landing + centre - near) k++
    if (k < notes.length && notes[k]! <= landing + centre + near) out.push(notes[k++]! - landing)
  }
  return out
}

/** With 95% intervals from drawing whole recordings again: the strokes of one recording resemble each other. */
function summary(counts: Count[]) {
  const figures = (list: Count[]) => {
    const [hits, landings, notes] = [0, 1, 2].map((i) => list.reduce((s, c) => s + [c.hits, c.landings, c.notes][i]!, 0)) as [number, number, number]
    return [hits / landings, hits / notes, (2 * hits) / (landings + notes)] as const
  }
  const random = new Random(5)
  const draws = Array.from({ length: DRAWS }, () => figures(counts.map(() => random.pick(counts))))
  const of = figures(counts)
  const at = (i: 0 | 1 | 2) => {
    const round = (v: number) => Number(v.toFixed(3))
    const all = draws.map((d) => d[i])
    return { share: round(of[i]), from: round(quantile(all, 0.025)), to: round(quantile(all, 0.975)) }
  }
  return { landings: at(0), notes: at(1), both: at(2), of: counts.reduce((s, c) => s + c.landings, 0) }
}

/**
 * How the size of a stroke goes with the time it takes: size = time to this power. The strokes are
 * those the page reads, and each one is compared with the usual one of its own recording, so nobody
 * counts as large for standing nearer. A gap over a second and a half is a pause, not a slow beat.
 */
export function sizeWithPace(runs: Run[]): { strokes: number; power: number } {
  const pairs = runs.flatMap(({ y, fps }) => {
    const reader = new StrokeReader()
    const strokes: [time: number, size: number][] = []
    let last = -Infinity
    y.forEach((v, i) => {
      const event = reader.next(i / fps, 1 - v)
      if (event?.type !== 'beat') return
      const gap = event.ictus - last
      if (gap > 0.25 && gap < 1.5) strokes.push([Math.log(gap), Math.log(event.size)])
      last = event.ictus
    })
    if (strokes.length < 12) return [] // too few to know what is usual there
    const usual = (k: 0 | 1) => strokes.reduce((sum, s) => sum + s[k], 0) / strokes.length
    const [time, size] = [usual(0), usual(1)]
    return strokes.map((s) => [s[0] - time, s[1] - size] as const)
  })
  const power = pairs.reduce((sum, [t, s]) => sum + t * s, 0) / pairs.reduce((sum, [t]) => sum + t * t, 0)
  return { strokes: pairs.length, power: Number(power.toFixed(2)) }
}
