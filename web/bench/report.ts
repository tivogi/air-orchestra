/**
 * Writes the figures of the documents and of the page from the files the
 * evaluations left, so nobody copies a number by hand. `npm run report`, or
 * `-- --check` to fail if something is out of date.
 */
import { readFile, writeFile } from 'node:fs/promises'

interface Share { share: number; from: number; to: number; of?: number }
interface Spread { p10: number; median: number; p90: number }
interface Followed { exact: Share; after_ms: Spread; first_ms: Spread }
interface Near { landings: Share; notes: Share; both: Share }
interface Real { within_120: Near; within_70: Near; chance: Near; after_ms: Spread }
interface Hurry {
  cameras: Record<string, { beats_played: number; time_stopped: number; players_who_lose_a_tenth: number; volume_db: { median: number } }>
  films: { bpm: number; size: number; shutter_ms: number; lost: number; misnamed: number; nobody_conducts: number; beats_played: number; longest_gap_s: number }[]
}
type Player = 'ours' | 'answers' | 'runs_on'

const root = new URL('../../', import.meta.url)
const read = async (file: string) => JSON.parse(await readFile(new URL(`docs/evaluation/${file}.json`, root), 'utf8'))
const control = await read('control')
const hands = await read('hands')
const beginners = await read('beginners')
const [before, now] = [await read('hurry-before'), await read('hurry')] as [Hurry, Hurry]

const pc = (v: number, digits = 1) => `${(v * 100).toFixed(digits)}%`
const range = (s: Share) => `${pc(s.share)} (${(s.from * 100).toFixed(1)}–${(s.to * 100).toFixed(1)})`
const between = (values: number[], unit = '') => { const [a, b] = [Math.min(...values), Math.max(...values)]; return a === b ? `${a}${unit}` : `${a} to ${b}${unit}` }
const spread = (s: Spread) => `${s.median} ms (${s.p10}–${s.p90})`
const table = (head: string[], rows: (string | number)[][]) => [head, head.map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n')

const SCENES: Record<string, string> = {
  steady: 'Steady', breathing: 'Breathing with the phrase', slowing: 'Slowing down', pushing: 'Speeding up',
  step: 'A sudden new tempo', hold: 'A hold in the middle', hush: 'Suddenly very soft',
}
const scenes = control.scenes as Record<string, Record<Player, Followed>>
const all = Object.values(scenes)
const real = control.real_conductors as { minutes: number; recordings: number; visitor: Record<Player, Real>; conductor: Record<Player, Real> }
const exact = (player: Player) => Math.min(...all.map((s) => s[player].exact.share))
const after = (player: Player) => all.map((s) => s[player].after_ms.median)
const idle = control.idle as Record<string, { silent: Share; most_notes: number }>
const ahead = Object.keys(control.delays)

interface Clumsy { stops_per_minute: number; time_stopped: number; beats_off: number; notes_after_stopping: { mean: number; most: number }; waits: Share; starts_again: Share; exact_with_a_clean_hand: Share }
const [letter, kind] = [beginners.to_the_letter, beginners.forgiving] as Clumsy[] as [Clumsy, Clumsy]
const forgiving: [string, (c: Clumsy) => string][] = [
  ['Times per minute that the music stops although the hand goes on', (c) => c.stops_per_minute.toFixed(1)],
  ['Share of that time that the music is stopped', (c) => pc(c.time_stopped)],
  ['It waits when the hand really stops', (c) => range(c.waits)],
  ['Exact count with a clean hand', (c) => range(c.exact_with_a_clean_hand)],
]
const both = (of: (h: Hurry) => string) => [of(before), of(now)]
const parts: Record<string, string> = {
  hurry: table(['', 'Before', 'Now'], Object.keys(now.cameras).sort().reverse().flatMap((fps) => {
    const at = (h: Hurry) => h.cameras[fps]!
    const camera = `${fps} pictures per second`
    return [
      [`Beats that sound, ${camera}`, ...both((h) => pc(at(h).beats_played))],
      ['People who lose one beat in ten or more', ...both((h) => pc(at(h).players_who_lose_a_tenth))],
      ['Time that the music is stopped', ...both((h) => pc(at(h).time_stopped))],
      ['Volume after speeding up', ...both((h) => `${at(h).volume_db.median.toFixed(1)} dB`)],
    ]
  })),
  films: table(['Beats per minute', 'Size of the stroke', 'Shutter', 'Pictures without the hand', 'With the wrong name', 'Beats that sound, before', 'Now'],
    now.films.map((f, i) => ({ f, old: before.films[i]! })).filter(({ f }) => f.lost + f.misnamed > 0.05)
      .map(({ f, old }) => [f.bpm, `${f.size * 100}% of the picture`, `${f.shutter_ms} ms`, pc(f.lost, 0), pc(f.misnamed, 0), pc(old.beats_played, 0), pc(f.beats_played, 0)])),
  forgiving: table(['', 'To the letter', 'Forgiving, the default'], forgiving.map(([name, of]) => [name, of(letter), of(kind)])),
  beginners: table(['', 'To the letter', 'Forgiving, the default'], [
    ...forgiving.slice(0, 2),
    [`Notes played of more or of less, of ${beginners.beats}`, (c: Clumsy) => c.beats_off.toFixed(1)],
    ['Notes after the hand stops, on average and at most', (c: Clumsy) => `${c.notes_after_stopping.mean.toFixed(2)} and ${c.notes_after_stopping.most}`],
    ['It starts again when the hand does', (c: Clumsy) => range(c.starts_again)],
    ...forgiving.slice(2),
  ].map(([name, of]) => [name as string, (of as (c: Clumsy) => string)(letter), (of as (c: Clumsy) => string)(kind)])),
  summary: table(['Question', 'Air Orchestra', 'A player that answers each landing', 'Measured on'], [
    ['How long after the hand does the note sound?', `${between(after('ours'))} ms`, `${between(after('answers'))} ms`, `Medians of ${all.length} scenes, ${control.performances_per_scene} simulated performances each, with ${control.ahead_ms} ms between the movement and the sound`],
    ['Does it play exactly the beats conducted?', `${pc(exact('ours'))} or more in each scene`, `${pc(exact('answers'))} or more`, 'The same performances'],
    ['Does it wait when the hand waits?', `${pc(control.holds.still.share)} of holds; ${pc(control.holds.swaying.share)} if the hand sways`, '', `${control.holds.still.of} and ${control.holds.swaying.of} holds`],
    ['Can it follow professional conductors?', `Agreement ${real.conductor.ours.within_120.both.share.toFixed(2)}, where chance gives ${real.conductor.ours.chance.both.share.toFixed(2)}`, `${real.conductor.answers.within_120.both.share.toFixed(2)}`, `${real.minutes} minutes of Haitink and Mehta`],
    ['Is it a fist?', `Catches ${pc(hands.fist.caught)} with ${hands.fist.false_per_1000.toFixed(1)} false alarms per 1,000 hands`, '', `${hands.hands.toLocaleString('en')} photographs of ${hands.people.toLocaleString('en')} people it never saw`],
  ]),
  scenes: table(['Scene', 'Exact count', 'Note after the hand', 'First note', 'Answers: exact', 'Answers: note after', 'Runs on: exact'],
    Object.entries(SCENES).map(([id, name]) => {
      const { ours, answers, runs_on } = scenes[id]!
      return [name, range(ours.exact), spread(ours.after_ms), `${ours.first_ms.median} ms`, range(answers.exact), spread(answers.after_ms), pc(runs_on.exact.share)]
    })),
  delays: table(['From the movement to the sound', 'Ours: note after the hand', 'Ours: exact count', 'Answers: note after', 'Answers: exact count'],
    ahead.map((ms) => { const { ours, answers } = control.delays[ms] as Record<Player, Followed>; return [`${ms} ms`, spread(ours.after_ms), range(ours.exact), spread(answers.after_ms), range(answers.exact)] })),
  idle: table(['Movement', 'Performances with no note', 'Most notes heard'],
    Object.entries(idle).map(([name, i]) => [name[0]!.toUpperCase() + name.slice(1), pc(i.silent.share), i.most_notes])),
  webcams: table(['Camera', 'Exact count', 'Note after the hand'],
    [['60 pictures per second', '60'], ['30 pictures per second', '30'], ['15 pictures per second', '15'], ['Twice the noise', 'noise'], ['One picture in ten lost', 'lost']]
      .map(([name, id]) => { const w = control.webcams[id!] as Followed; return [name!, range(w.exact), spread(w.after_ms)] })),
  conductors: table(['Player', 'Agreement (F1) within 120 ms', 'Landings with a note', 'Notes on a landing', 'By chance', 'F1 within 70 ms', 'Note after the hand'],
    ([['Ours, `?lead=conductor`', real.conductor.ours], ['Ours, as a visitor', real.visitor.ours], ['Answers each landing', real.conductor.answers], ['Runs on by itself', real.visitor.runs_on]] as [string, Real][])
      .map(([name, f]) => [name, `${f.within_120.both.share.toFixed(2)} (${f.within_120.both.from.toFixed(2)}–${f.within_120.both.to.toFixed(2)})`, pc(f.within_120.landings.share), pc(f.within_120.notes.share), f.chance.both.share.toFixed(2), f.within_70.both.share.toFixed(2), `${f.after_ms.median} ms`])),
  hands: table(['', 'ROC-AUC', 'PR-AUC', 'Caught', 'False alarms per 1,000'], [
    ['Fist', hands.fist.roc_auc, hands.fist.pr_auc, pc(hands.fist.caught), hands.fist.false_per_1000],
    ['Open hand', hands.open.roc_auc, hands.open.pr_auc, pc(hands.open.caught), hands.open.false_per_1000],
    ['Fist, with the usual rule', hands.rule_fist.roc_auc.toFixed(4), hands.rule_fist.pr_auc, '', ''],
    ['Fist, with the best rule we found', hands.best_rule_fist.roc_auc.toFixed(4), hands.best_rule_fist.pr_auc, pc(hands.best_rule_fist.caught), hands.best_rule_fist.false_per_1000],
    ...Object.entries(hands.shaken as Record<string, { roc_auc: number; caught: number; false_per_1000: number }>).map(([much, h]) => [`Fist, points shaken by ${much} of the hand`, h.roc_auc.toFixed(4), '', pc(h.caught), h.false_per_1000]),
  ]),
}

let stale = 0
async function put(file: string, text: string): Promise<void> {
  const address = new URL(file, root)
  if ((await readFile(address, 'utf8').catch(() => '')) === text) return
  stale++
  if (process.argv.includes('--check')) console.error(`${file} does not match docs/evaluation. Run npm run report.`)
  else await writeFile(address, text)
}

for (const file of ['README.md', 'docs/EVALUATION.md']) {
  const before = await readFile(new URL(file, root), 'utf8')
  await put(file, before.replace(/(<!-- figures: (\w+) -->\n)[\s\S]*?(\n<!-- end -->)/g, (_, open, name, close) => {
    if (!parts[name]) throw new Error(`${file} asks for the figures "${name}", which do not exist`)
    return `${open}\n${parts[name]}\n${close}`
  }))
}

// What the page says about itself, for the visitor's settings.
await put('web/src/figures.json', JSON.stringify({
  performances: all.length * control.performances_per_scene,
  exact: Math.floor(exact('ours') * 100),
  // The least it gains over waiting to see the landing, in tens.
  earlier: Math.round(Math.min(...all.map((s) => s.answers.after_ms.median - s.ours.after_ms.median)) / 10) * 10,
}, null, 1) + '\n')

if (stale && process.argv.includes('--check')) process.exit(1)
