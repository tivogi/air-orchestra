import { ODE } from '../score/score.ts'

/** A selection of Bravura, by its SMuFL code points. */
export const SIGN = {
  clef: '\uE050', sharp: '\uE262', common: '\uE08A', half: '\uE0A3', black: '\uE0A4', flag: '\uE240', dot: '\uE1E7', fermata: '\uE4C0', quarter: '\uE1D5', metronomeHalf: '\uE1D3',
}
/** From very soft to very loud. */
export const DYNAMICS = ['\uE52B', '\uE520', '\uE52C', '\uE52D', '\uE522', '\uE52F']

const STEPS: Record<number, number> = { 0: 0, 1: 0, 2: 1, 4: 2, 5: 3, 6: 3, 7: 4, 8: 4, 9: 5, 11: 6 }

/** Place on the staff in treble clef: 0 is the bottom line, 1 the first space. */
export function position(midi: number): number {
  return (Math.floor(midi / 12) - 5) * 7 + STEPS[midi % 12]! - 2
}

export interface Sign { at: number; length: number; place: number; tied: boolean; /** Tied to the one before. */ joined: boolean; /** Joined to the next eighth. */ beam: boolean; /** Joined to the one before. */ beamed: boolean }

export const TUNE: Sign[] = ODE.tune.map(([at, length, midi, tie], i, all) => {
  const next = all[i + 1]
  const before = all[i - 1]
  const eighth = length === 0.5
  const pair = (a: number[], b: number[] | undefined) => b !== undefined && a[1] === 0.5 && b[1] === 0.5 && Math.floor(a[0]!) === Math.floor(b[0]!)
  return { at, length, place: position(midi), tied: tie === 1, joined: before?.[3] === 1, beam: eighth && pair([at, length], next), beamed: eighth && before !== undefined && pair(before, [at, length]) }
})

/** The words a score uses for a tempo. */
export function tempoWord(bpm: number): string {
  if (bpm < 56) return 'Largo'
  if (bpm < 70) return 'Adagio'
  if (bpm < 88) return 'Andante'
  if (bpm < 108) return 'Moderato'
  if (bpm < 134) return 'Allegro'
  if (bpm < 160) return 'Vivace'
  return 'Presto'
}
