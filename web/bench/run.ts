/**
 * Measures the gestures and writes docs/evaluation/control.json.
 *
 *   node bench/run.ts                practice conductors
 *   node bench/run.ts --open-test    the closed ones, once the settings are final
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { CONDUCTOR, VISITOR } from '../src/gestures/podium.ts'
import { perform, type Performance, type Webcam } from '../src/ghost/conducting.ts'
import { listen, react, runOn } from './listen.ts'
import { CLOSED, PRACTICE, followReal, realRuns } from './real.ts'
import { RESTING, SCENES } from './scenes.ts'
import { quantile, share } from './score.ts'

const open = process.argv.includes('--open-test')
const FIRST = open ? 10_001 : 1
const N = open ? 400 : 200
const seeds = Array.from({ length: N }, (_, i) => FIRST + i)
const ms = (seconds: number) => Math.round(seconds * 1000)

function follow(performances: Performance[], player: (p: Performance) => number[]) {
  const starts = new Set<number>()
  let exact = 0
  const errors: number[] = []
  const entries: number[] = []
  for (const p of performances) {
    const sounded = player(p)
    const same = sounded.length === p.strokes.length
    if (same) exact++
    p.strokes.forEach((s, i) => {
      if (sounded[i] === undefined) return
      const upbeat = i === 0 || p.strokes[i - 1]!.to < s.from - 0.01
      if (upbeat) starts.add(i)
      ;(upbeat ? entries : errors).push(sounded[i]! - s.to - VISITOR.lead)
    })
  }
  const off = errors.map(Math.abs)
  return {
    exact: share(exact, performances.length),
    median_ms: ms(quantile(off, 0.5)), p90_ms: ms(quantile(off, 0.9)), bias_ms: ms(quantile(errors, 0.5)),
    entry_median_ms: ms(quantile(entries.map(Math.abs), 0.5)), entry_p90_ms: ms(quantile(entries.map(Math.abs), 0.9)),
  }
}

const ours = (p: Performance) => listen(p).sounded
const scenes: Record<string, unknown> = {}
for (const [name, script] of Object.entries(SCENES)) {
  const all = seeds.map((seed) => perform(seed, script))
  scenes[name] = { ours: follow(all, ours), runs_on: follow(all, runOn), reacts: follow(all, (p) => react(p, VISITOR.ahead)) }
}

// During a hold the score must not move, and nothing may sound while the hand rests.
let holds = 0, kept = 0
const before: number[] = []
for (const seed of seeds) {
  const p = perform(seed, SCENES.hold!)
  const { sounded } = listen(p)
  for (const h of p.holds) {
    holds++
    if (!sounded.some((t) => t > h.from + 0.25 && t < h.to)) kept++
    before.push(runOn(p).filter((t) => t > h.from + 0.25 && t < h.to).length)
  }
}
const resting = seeds.slice(0, 60).map((seed) => perform(seed, RESTING))
const falseBeats = resting.reduce((sum, p) => sum + listen(p).sounded.length, 0) / resting.length

// Volume: does it say what the size of the gesture says, and is it still between beats?
const wanted: number[] = [], got: number[] = [], swing: number[] = []
for (const seed of seeds.slice(0, 120)) {
  const p = perform(seed, (r) => [{ do: 'rest', seconds: 1 }, { do: 'beats', bpm: Array.from({ length: 40 }, () => 96), size: Array.from({ length: 40 }, (_, i) => 0.16 * Math.exp(0.7 * Math.sin(i / 6 + r.unit() * 0.4))) }])
  const { levels } = listen(p)
  p.strokes.slice(8).forEach((s) => {
    const inside = levels.filter((l) => l.time > s.to + 0.25 && l.time < s.to + 0.5)
    if (!inside.length) return
    wanted.push(s.size)
    got.push(inside.at(-1)!.level)
    swing.push(Math.max(...inside.map((l) => l.level)) - Math.min(...inside.map((l) => l.level)))
  })
}

const cameras: Record<string, Webcam> = {
  '15 pictures per second': { fps: 15 }, '30': { fps: 30 }, '60': { fps: 60 },
  'twice the noise': { noise: 0.008 }, 'one picture in ten lost': { lost: 0.12 },
}
const webcams = Object.fromEntries(Object.entries(cameras).map(([name, set]) =>
  [name, follow(seeds.slice(0, 150).map((seed) => perform(seed, SCENES.breathing!, set)), ours)]))

const who = open ? CLOSED : PRACTICE
const runs = realRuns(who)
const real = runs && {
  who, minutes: Number((runs.reduce((sum, r) => sum + r.y.length / r.fps, 0) / 60).toFixed(1)),
  conductor_mode: followReal(runs, CONDUCTOR), visitor_mode: followReal(runs, VISITOR),
  each: Object.fromEntries(who.map((name) => [name, followReal(runs.filter((r) => r.who === name), CONDUCTOR).ours])),
}

const report = {
  conductors: open ? 'closed' : 'practice', performances_per_scene: N, lead_ms: ms(VISITOR.lead), scenes,
  holds: { ...share(kept, holds), notes_played_by_a_tempo_that_runs_on: quantile(before, 0.5) },
  resting: { minutes: resting.length, notes_per_minute: falseBeats },
  volume: { rank_correlation: Number(spearman(wanted, got).toFixed(3)), swing_between_beats: Number(quantile(swing, 0.5).toFixed(3)) },
  webcams, real_conductors: real,
}
console.log(JSON.stringify(report, null, 1))
if (open) {
  const folder = new URL('../../docs/evaluation/', import.meta.url)
  mkdirSync(folder, { recursive: true })
  writeFileSync(new URL('control.json', folder), JSON.stringify(report, null, 1) + '\n')
}

function spearman(a: number[], b: number[]): number {
  const rank = (v: number[]) => {
    const order = v.map((x, i) => [x, i] as const).sort((p, q) => p[0] - q[0])
    const out = new Array<number>(v.length)
    order.forEach(([, i], r) => (out[i] = r))
    return out
  }
  const [x, y] = [rank(a), rank(b)]
  const mean = (a.length - 1) / 2
  const top = x.reduce((s, v, i) => s + (v - mean) * (y[i]! - mean), 0)
  return top / x.reduce((s, v) => s + (v - mean) ** 2, 0)
}
