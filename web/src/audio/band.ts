import type { Slice } from '../gestures/podium.ts'
import type { Note, Player } from '../score/score.ts'
import type { Voice } from './orchestra.ts'

/** What the band needs from an orchestra. The tests use one that only writes down. */
export interface Instruments {
  play(section: string, instrument: string, midi: number, time: number): Voice
}

/**
 * Turns pieces of score into notes with a beginning and an end.
 *
 * A note is not given a length in seconds, because nobody knows it yet. It
 * sounds until the score passes its end, and the score only passes when the
 * hand says so. That is all a hold needs.
 */
export class Band {
  private readonly orchestra: Instruments
  private readonly sections: readonly string[]
  private sounding: { end: number; section: number; voice: Voice }[] = []

  constructor(orchestra: Instruments, sections: readonly string[]) {
    this.orchestra = orchestra
    this.sections = sections
  }

  /** `at` turns seconds of the page into seconds of the sound card. */
  play(slice: Slice, players: readonly Player[], at: (time: number) => number): void {
    const when = (beat: number) =>
      at(slice.to > slice.from ? slice.start + ((beat - slice.from) / (slice.to - slice.from)) * (slice.end - slice.start) : slice.start)
    this.sounding = this.sounding.filter(({ end, voice }) => {
      if (end > slice.to) return true
      // A hair late, so that one note hands over to the next.
      voice.release(when(Math.max(end, slice.from)) + 0.015)
      return false
    })
    for (const { section, instrument, note } of players) {
      const [beat, length, midi]: Note = note
      const voice = this.orchestra.play(this.sections[section]!, instrument, midi, when(beat))
      this.sounding.push({ end: beat + length, section, voice })
    }
  }

  /** Silence now. What is left is the hall. */
  cut(time: number): void {
    for (const { voice } of this.sounding) voice.release(time, 0.05)
    this.sounding = []
  }

  /** One section stops. */
  rest(section: number, time: number): void {
    this.sounding = this.sounding.filter((s) => {
      if (s.section !== section) return true
      s.voice.release(time, 0.12)
      return false
    })
  }

  get voices(): number {
    return this.sounding.length
  }
}
