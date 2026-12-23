import ode from './ode.json' with { type: 'json' }

/** [beat, length, midi]. */
export type Note = [number, number, number]

export type SectionId = 'low' | 'violins' | 'winds' | 'brass' | 'drums'

export interface Part { id: string; written: Note[]; early: Note[] }
export interface Section { id: SectionId; entry: number; instruments: Part[] }

export interface Score {
  beats: number
  sections: Section[]
  /** What the staff shows: the leading voice. The last value says it is tied to the next one. */
  tune: [number, number, number, number][]
}

export const ODE = ode as unknown as Score

export const SECTIONS = ODE.sections.map((s) => s.id)

export interface Player { section: number; instrument: string; note: Note }

/**
 * Which notes start between two moments of the score.
 *
 * Each section has what Beethoven wrote. If somebody calls it before its
 * entrance, it plays what it will play later over the same bar of the theme,
 * so an early entrance always fits.
 */
export class Stand {
  private readonly score: Score
  /** Beat from which each section was called by hand, or null. */
  private readonly called: (number | null)[]
  private readonly resting: boolean[]

  constructor(score: Score = ODE) {
    this.score = score
    this.called = score.sections.map(() => null)
    this.resting = score.sections.map(() => false)
  }

  /** Playing now: because it is written, or because it was called. */
  awake(section: number, beat: number): boolean {
    if (this.resting[section]) return false
    return beat >= this.score.sections[section]!.entry - 0.05 || this.called[section] !== null
  }

  /** It comes in on the next beat. */
  call(section: number, beat: number): void {
    this.resting[section] = false
    this.called[section] ??= Math.ceil(beat - 0.05)
  }

  /** It stops at once, until it is called again. */
  rest(section: number): void {
    this.resting[section] = true
    this.called[section] = null
  }

  /** Notes that start in [from, to). */
  between(from: number, to: number): Player[] {
    const out: Player[] = []
    this.score.sections.forEach((section, s) => {
      if (this.resting[s]) return
      const called = this.called[s]
      for (const part of section.instruments) {
        const early = called !== null && called !== undefined && part.early.length > 0
        if (early) for (const note of starting(part.early, from, to)) if (note[0] >= called) out.push({ section: s, instrument: part.id, note })
        for (const note of starting(part.written, from, to)) {
          // Once called, the later part takes the place of the first notes of a small entrance.
          if (early && note[0] >= called && covered(part.early, note[0])) continue
          out.push({ section: s, instrument: part.id, note })
        }
      }
    })
    return out
  }
}

function starting(notes: Note[], from: number, to: number): Note[] {
  let low = 0
  let high = notes.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (notes[middle]![0] < from) low = middle + 1
    else high = middle
  }
  const out: Note[] = []
  for (let i = low; i < notes.length && notes[i]![0] < to; i++) out.push(notes[i]!)
  return out
}

/** The bars where a section has something to play early. */
function covered(early: Note[], beat: number): boolean {
  const last = early.at(-1)!
  return beat < Math.ceil((last[0] + last[1]) / 4) * 4
}
