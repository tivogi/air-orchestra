import type { Hall } from '../src/concert.ts'

/** An orchestra that only writes down what it was asked. */
export class Paper implements Hall {
  readonly attack = 0.05
  notes: { section: string; instrument: string; midi: number; from: number; to: number | null }[] = []
  levels: number[] = []
  fronts: (string | null)[] = []
  claps = 0
  play(section: string, instrument: string, midi: number, from: number) {
    const note = { section, instrument, midi, from, to: null as number | null }
    this.notes.push(note)
    return { release: (time: number) => void (note.to ??= time) }
  }
  level(value: number) { this.levels.push(value) }
  feature(section: string | null) { this.fronts.push(section) }
  clap() { this.claps++ }
}
