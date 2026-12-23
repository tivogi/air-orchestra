import { existsSync, readFileSync } from 'node:fs'
import { VISITOR, type PodiumOptions } from '../src/gestures/podium.ts'
import type { Performance } from '../src/ghost/conducting.ts'
import { listen, react, runOn } from './listen.ts'
import { quantile, share } from './score.ts'

/** Two conductors stay closed until the end: the settings were chosen without them. */
export const PRACTICE = ['Abbado', 'Bernstein', 'Dudamel']
export const CLOSED = ['Haitink', 'Mehta']

interface Run { who: string; fps: number; y: number[]; beats: number[] }

export function realRuns(who: string[]): Run[] | null {
  const path = new URL('../../data/cache/conductors.json', import.meta.url)
  if (!existsSync(path)) return null
  return (JSON.parse(readFileSync(path, 'utf8')) as Run[]).filter((r) => who.includes(r.who))
}

/** Close enough to feel as the same moment. */
const NEAR = 0.12

/**
 * The page listens to a real hand, picture by picture. Afterwards, with the
 * whole movement on the table, we look at where the hand really landed. A
 * landing counts when a note sounded there, once.
 */
export function followReal(runs: Run[], options: PodiumOptions = VISITOR) {
  const players = { ours: (p: Performance) => listen(p, options).sounded, runs_on: (p: Performance) => runOn(p, options), reacts: (p: Performance) => react(p, options.ahead) }
  return Object.fromEntries(Object.entries(players).map(([name, play]) => {
    let hit = 0, landings = 0, extra = 0, notes = 0
    const off: number[] = []
    for (const r of runs) {
      const frames = r.y.map((y, i) => ({ time: i / r.fps, x: 0.6, y }))
      const sounded = play({ frames, strokes: [], holds: [], end: frames.length / r.fps }).filter((t) => t !== undefined)
      const free = new Set(sounded)
      // The first landing is the upbeat that sets the orchestra going.
      for (const beat of r.beats.slice(1)) {
        landings++
        const best = [...free].reduce<number | null>((a, t) => (a === null || Math.abs(t - beat - options.lead) < Math.abs(a - beat - options.lead) ? t : a), null)
        if (best === null || Math.abs(best - beat - options.lead) > NEAR) continue
        free.delete(best)
        hit++
        off.push(Math.abs(best - beat - options.lead))
      }
      notes += sounded.length
      extra += free.size
    }
    return [name, { landings: share(hit, landings), notes_on_a_landing: share(notes - extra, notes), median_ms: Math.round(quantile(off, 0.5) * 1000), p90_ms: Math.round(quantile(off, 0.9) * 1000) }]
  }))
}
