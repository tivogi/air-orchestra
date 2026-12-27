/**
 * Measures the gestures and writes docs/evaluation/control.json.
 *
 *   node bench/run.ts                practice conductors
 *   node bench/run.ts --publish      the closed ones, once the settings are final
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { CONDUCTOR, VISITOR, timing } from '../src/gestures/podium.ts'
import { perform, type Part, type Performance, type Webcam } from '../src/ghost/conducting.ts'
import { Random } from '../src/ghost/random.ts'
import { answer, listen, runOn } from './listen.ts'
import { CLOSED, PRACTICE, followReal, realRuns, sizeWithPace } from './real.ts'
import { IDLE, SCENES, SWAYING } from './scenes.ts'
import { quantile, share } from './score.ts'

const publish = process.argv.includes('--publish')
/** Performances that no setting has seen. The first evaluation used the ones from 10,001 on. */
const FIRST = publish ? 20_001 : 1
const N = publish ? 400 : 100
const seeds = Array.from({ length: N }, (_, i) => FIRST + i)
const ms = (seconds: number) => Math.round(seconds * 1000)

function follow(performances: Performance[], player: (p: Performance) => number[]) {
  let exact = 0
  const after: number[] = []
  const entries: number[] = []
  for (const p of performances) {
    const sounded = player(p)
    if (sounded.length === p.strokes.length) exact++
    p.strokes.forEach((s, i) => {
      if (sounded[i] === undefined) return
      const upbeat = i === 0 || p.strokes[i - 1]!.to < s.from - 0.01
      ;(upbeat ? entries : after).push(sounded[i]! - s.to)
    })
  }
  const spread = (v: number[]) => ({ p10: ms(quantile(v, 0.1)), median: ms(quantile(v, 0.5)), p90: ms(quantile(v, 0.9)) })
  return { exact: share(exact, performances.length), after_ms: spread(after), first_ms: spread(entries) }
}

const visitor = timing(VISITOR)
const conductor = timing(CONDUCTOR)
const ours = (p: Performance) => listen(p).sounded
const scenes = Object.fromEntries(Object.entries(SCENES).map(([name, script]) => {
  const all = seeds.map((seed) => perform(seed, script))
  return [name, { ours: follow(all, ours), answers: follow(all, (p) => answer(p)), runs_on: follow(all, runOn) }]
}))

// The slower the computer, the earlier a note has to be decided.
const breathing = seeds.slice(0, 150).map((seed) => perform(seed, SCENES.breathing!))
const delays = Object.fromEntries([0.08, 0.12, 0.16, 0.2, 0.24].map((ahead) => {
  const options = timing(VISITOR, ahead)
  return [ms(ahead), { ours: follow(breathing, (p) => listen(p, options).sounded), answers: follow(breathing, (p) => answer(p, options)) }]
}))

// During a hold the score must not move, and nothing may sound while the hand is still.
const during = (script: (r: Random) => Part[], player: (p: Performance) => number[]) =>
  seeds.flatMap((seed) => {
    const p = perform(seed, script)
    const sounded = player(p)
    return p.holds.map((h) => sounded.filter((t) => t > h.from + visitor.lead + 0.2 && t < h.to).length)
  })
const still = during(SCENES.hold!, ours)
const swaying = during(SWAYING, ours)

const idle = Object.fromEntries(Object.entries(IDLE).map(([name, film]) => {
  const notes = seeds.slice(0, 200).map((seed) => ours({ frames: film(new Random(seed)), strokes: [], holds: [], end: 8 }).length)
  return [name, { silent: share(notes.filter((n) => n === 0).length, notes.length), most_notes: Math.max(...notes) }]
}))

// The hand leaves the picture in the middle of a bar.
const alone = seeds.slice(0, 200).map((seed) => {
  const p = perform(seed, SCENES.steady!)
  const gone = p.strokes[12]!.from
  return listen(p, visitor, (time) => time < gone).sounded.filter((t) => t > gone + visitor.lead).length
})

// Volume: does it say what the size of the gesture says, is it still between beats, and does it stay where it is?
const wanted: number[] = [], got: number[] = [], swing: number[] = []
const waves = (r: Random): Part[] => [{ do: 'rest', seconds: 1 }, { do: 'beats', bpm: Array.from({ length: 40 }, () => 96), size: Array.from({ length: 40 }, (_, i) => 0.16 * Math.exp(0.7 * Math.sin(i / 6 + r.unit() * 0.4))) }]
for (const seed of seeds.slice(0, 120)) {
  const p = perform(seed, waves)
  const { levels } = listen(p)
  p.strokes.slice(8).forEach((s) => {
    const inside = levels.filter((l) => l.time > s.to + 0.25 && l.time < s.to + 0.5)
    if (!inside.length) return
    wanted.push(s.size)
    got.push(inside.at(-1)!.level)
    swing.push(Math.max(...inside.map((l) => l.level)) - Math.min(...inside.map((l) => l.level)))
  })
}
const DECIBELS = 30
const drift = Object.fromEntries([0.08, 0.15, 0.3].map((size) => [size, Number(quantile(seeds.slice(0, 20).map((seed) => {
  const p = perform(seed, () => [{ do: 'rest', seconds: 1 }, { do: 'beats', bpm: Array.from({ length: 192 }, () => 108), size }])
  const at = (from: number, to: number) => { const l = listen(p).levels.filter((l) => l.time > p.strokes[from]!.to && l.time < p.strokes[to]!.to).map((l) => l.level); return quantile(l, 0.5) }
  return (at(180, 191) - at(1, 12)) * DECIBELS
}), 0.5).toFixed(1))]))

const cameras: Record<string, Webcam> = {
  '60': { fps: 60 }, '30': { fps: 30 }, '15': { fps: 15 }, noise: { noise: 0.008 }, lost: { lost: 0.12 },
}
const webcams = Object.fromEntries(Object.entries(cameras).map(([name, set]) =>
  [name, follow(seeds.slice(0, 150).map((seed) => perform(seed, SCENES.breathing!, set)), ours)]))

const who = publish ? CLOSED : PRACTICE
const runs = realRuns(who)
const practice = realRuns(PRACTICE) // a setting comes from here, so it is never measured on the closed ones
const real = runs && {
  who, recordings: runs.length, minutes: Number((runs.reduce((sum, r) => sum + r.y.length / r.fps, 0) / 60).toFixed(1)),
  visitor: followReal(runs, visitor), conductor: followReal(runs, conductor),
}

const report = {
  conductors: publish ? 'closed' : 'practice', performances_per_scene: N, first_seed: FIRST,
  ahead_ms: ms(visitor.ahead), lead_ms: { visitor: ms(visitor.lead), conductor: ms(conductor.lead) },
  scenes, delays,
  holds: { still: share(still.filter((n) => n === 0).length, still.length), swaying: share(swaying.filter((n) => n === 0).length, swaying.length), notes_while_swaying: quantile(swaying, 0.5), notes_by_a_tempo_that_runs_on: quantile(during(SCENES.hold!, runOn), 0.5) },
  idle, notes_without_a_hand: { median: quantile(alone, 0.5), most: Math.max(...alone) },
  volume: { rank_correlation: Number(spearman(wanted, got).toFixed(3)), swing_between_beats: Number(quantile(swing, 0.5).toFixed(3)), decibels_gained_by_a_steady_gesture: drift },
  webcams, size_with_pace: practice && { who: PRACTICE, ...sizeWithPace(practice) }, real_conductors: real,
}
console.log(JSON.stringify(report, null, 1))
if (publish) {
  const folder = new URL('../../docs/evaluation/', import.meta.url)
  mkdirSync(folder, { recursive: true })
  writeFileSync(new URL('control.json', folder), JSON.stringify(report, null, 1) + '\n')
}

function spearman(a: number[], b: number[]): number {
  const rank = (v: number[]) => {
    const order = v.map((x, i) => [x, i] as const).sort((p, q) => p[0] - q[0])
    const out: number[] = Array.from({ length: v.length })
    // Equal values share the middle of their places.
    for (let i = 0; i < order.length; ) {
      let j = i
      while (j + 1 < order.length && order[j + 1]![0] === order[i]![0]) j++
      for (let k = i; k <= j; k++) out[order[k]![1]] = (i + j) / 2
      i = j + 1
    }
    return out
  }
  const [x, y] = [rank(a), rank(b)]
  const mean = (a.length - 1) / 2
  const top = x.reduce((s, v, i) => s + (v - mean) * (y[i]! - mean), 0)
  return top / Math.sqrt(x.reduce((s, v) => s + (v - mean) ** 2, 0) * y.reduce((s, v) => s + (v - mean) ** 2, 0))
}
