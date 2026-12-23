/**
 * Writes the figures of the documents from the files the evaluations left, so
 * nobody copies a number by hand. `npm run report`, or `-- --check` to fail if
 * a document is out of date.
 */
import { readFile, writeFile } from 'node:fs/promises'

interface Share { share: number; from: number; to: number; of: number }
interface Played { exact: Share; median_ms: number; p90_ms: number; entry_median_ms: number }
interface Followed { landings: Share; notes_on_a_landing: Share; median_ms: number; p90_ms: number }

const docs = new URL('../../', import.meta.url)
const read = async (file: string) => JSON.parse(await readFile(new URL(`docs/evaluation/${file}.json`, docs), 'utf8'))
const control = await read('control')
const hands = await read('hands')

const pc = (v: number) => `${(v * 100).toFixed(1)}%`
const range = (s: Share) => `${pc(s.share)} (${(s.from * 100).toFixed(1)}–${(s.to * 100).toFixed(1)})`
const table = (head: string[], rows: (string | number)[][]) => [head, head.map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n')

const SCENES: Record<string, string> = {
  steady: 'Steady', breathing: 'Breathing with the phrase', slowing: 'Slowing down', pushing: 'Speeding up',
  step: 'A sudden new tempo', hold: 'A hold in the middle', hush: 'Suddenly very soft',
}
const scenes = control.scenes as Record<string, Record<'ours' | 'runs_on' | 'reacts', Played>>
const real = control.real_conductors as { minutes: number; conductor_mode: Record<string, Followed>; visitor_mode: Record<string, Followed>; each: Record<string, Followed> }
const worst = Object.values(scenes).reduce((a, b) => (a.ours.exact.share < b.ours.exact.share ? a : b)).ours
const medians = Object.values(scenes).map((s) => s.ours.median_ms)

const parts: Record<string, string> = {
  summary: table(['Question', 'Result', 'Measured on'], [
    ['Is it a fist?', `ROC-AUC ${hands.fist.roc_auc.toFixed(4)} (${hands.fist.roc_auc_95.map((v: number) => v.toFixed(4)).join('–')}); catches ${pc(hands.fist.caught)} with ${hands.fist.false_per_1000.toFixed(1)} false alarms per 1,000 hands`, `${hands.hands.toLocaleString('en')} hands of ${hands.people.toLocaleString('en')} people it never saw`],
    ['Does it play exactly the beats conducted?', `At least ${pc(worst.exact.share)} of performances in each of ${medians.length} scenes`, `${control.performances_per_scene} new simulated performances per scene`],
    ['How far is the note from the hand?', `Median error ${Math.min(...medians)} to ${Math.max(...medians)} ms`, 'The same performances'],
    ['Does it wait when the hand waits?', `${pc(control.holds.share)} of holds`, `${control.holds.of} holds`],
    ['Can it follow real conductors?', `A note on ${pc(real.conductor_mode.ours!.landings.share)} of their strokes, median ${real.conductor_mode.ours!.median_ms} ms away`, `${real.minutes} minutes of Haitink and Mehta, opened once`],
  ]),
  scenes: table(['Scene', 'Exactly the beats conducted', 'Median error', '90% within', 'First note', 'Runs on by itself', 'Answers each stroke'],
    Object.entries(SCENES).map(([id, name]) => {
      const { ours, runs_on, reacts } = scenes[id]!
      return [name, range(ours.exact), `${ours.median_ms} ms`, `${ours.p90_ms} ms`, `${ours.entry_median_ms} ms`, pc(runs_on.exact.share), pc(reacts.exact.share)]
    })),
  webcams: table(['Camera', 'Exactly the beats conducted', 'Median error', '90% within'],
    [['60 pictures per second', '60'], ['30 pictures per second', '30'], ['15 pictures per second', '15 pictures per second'], ['Twice the noise', 'twice the noise'], ['One picture in ten lost', 'one picture in ten lost']]
      .map(([name, id]) => { const w = control.webcams[id!] as Played; return [name!, range(w.exact), `${w.median_ms} ms`, `${w.p90_ms} ms`] })),
  conductors: table(['Player', 'Strokes with a note', 'Notes on a stroke', 'Median distance', '90% within'],
    ([['Ours, one beat of 150 ms ahead', real.conductor_mode.ours], ['Ours, 50 ms ahead', real.visitor_mode.ours], ['Runs on by itself', real.conductor_mode.runs_on], ['Answers each stroke', real.conductor_mode.reacts], ['Ours, Haitink only', real.each.Haitink], ['Ours, Mehta only', real.each.Mehta]] as [string, Followed][])
      .map(([name, f]) => [name.replace('one beat of ', ''), range(f.landings), range(f.notes_on_a_landing), `${f.median_ms} ms`, `${f.p90_ms} ms`])),
  hands: table(['', 'ROC-AUC', 'PR-AUC', 'Caught', 'False alarms per 1,000'], [
    ['Fist', hands.fist.roc_auc, hands.fist.pr_auc, pc(hands.fist.caught), hands.fist.false_per_1000],
    ['Open hand', hands.open.roc_auc, hands.open.pr_auc, pc(hands.open.caught), hands.open.false_per_1000],
    ['Fist, with the usual rule', hands.rule_fist.roc_auc.toFixed(4), hands.rule_fist.pr_auc, '', ''],
    ...Object.entries(hands.shaken as Record<string, { roc_auc: number; caught: number; false_per_1000: number }>).map(([much, h]) => [`Fist, points shaken by ${much} of the hand`, h.roc_auc.toFixed(4), '', pc(h.caught), h.false_per_1000]),
  ]),
}

let stale = 0
for (const file of ['README.md', 'docs/EVALUATION.md']) {
  const address = new URL(file, docs)
  const before = await readFile(address, 'utf8')
  const after = before.replace(/(<!-- figures: (\w+) -->\n)[\s\S]*?(\n<!-- end -->)/g, (_, open, name, close) => `${open}\n${parts[name]!}\n${close}`)
  if (after === before) continue
  stale++
  if (process.argv.includes('--check')) console.error(`${file} does not match docs/evaluation. Run npm run report.`)
  else await writeFile(address, after)
}
if (stale && process.argv.includes('--check')) process.exit(1)
