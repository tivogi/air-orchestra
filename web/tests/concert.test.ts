import { describe, expect, it } from 'vitest'
import { perform, type Part } from '../src/ghost/conducting.ts'
import { Band } from '../src/audio/band.ts'
import { Concert, type Hall, type View } from '../src/concert.ts'
import { VISITOR } from '../src/gestures/podium.ts'
import { ODE, SECTIONS } from '../src/score/score.ts'

/** An orchestra that only writes down what it was asked. */
class Paper implements Hall {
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

const beats = (n: number, bpm = 100): Part => ({ do: 'beats', bpm: Array.from({ length: n }, () => bpm) })
const rest = (seconds: number): Part => ({ do: 'rest', seconds })

function play(parts: Part[], also: (concert: Concert, time: number, view: View | null) => void = () => {}) {
  const paper = new Paper()
  const concert = new Concert(paper, (t) => t)
  const p = perform(11, () => parts)
  const views: View[] = []
  for (const f of p.frames) {
    also(concert, f.time, views.at(-1) ?? null)
    views.push(concert.step({ time: f.time, baton: { x: f.x, y: f.y, fist: 0 }, other: null }))
  }
  return { paper, concert, views, p }
}

describe('a whole performance', () => {
  const { paper, concert, views } = play([rest(1), beats(192, 110), rest(4)])

  it('plays every note of the score once, and lets every one go', () => {
    const written = ODE.sections.flatMap((s) => s.instruments).reduce((sum, i) => sum + i.written.length, 0)
    expect(paper.notes).toHaveLength(written)
    expect(paper.notes.every((n) => n.to !== null && n.to > n.from)).toBe(true)
  })

  it('ends with silence and then applause, once', () => {
    expect(views.at(-1)!.act).toBe('applause')
    expect(paper.claps).toBe(1)
    const silence = views.filter((v) => v.act === 'silence').length
    expect(silence).toBeGreaterThan(10)
  })

  it('remembers one moment per beat', () => {
    expect(concert.journey.moments.map((m) => m.beat)).toEqual(Array.from({ length: 192 }, (_, i) => i))
  })

  it('never asks for a note in the past by more than a picture', () => {
    // Notes are decided ahead, so the sound card has time.
    let worst = 0
    let i = 0
    const paper2 = new Paper()
    const c = new Concert(paper2, (t) => t)
    for (const f of perform(12, () => [rest(1), beats(60, 90)]).frames) {
      c.step({ time: f.time, baton: { x: f.x, y: f.y, fist: 0 }, other: null })
      for (; i < paper2.notes.length; i++) worst = Math.max(worst, f.time - paper2.notes[i]!.from)
    }
    expect(worst).toBeLessThan(0.02)
  })
})

describe('what the hands decide', () => {
  it('holds the chord while the hand is still', () => {
    const { paper, concert, p } = play([rest(1), beats(9), rest(5), beats(4)])
    const hold = p.holds.at(-1)!
    const during = paper.notes.filter((n) => n.from < hold.from + 0.2 && n.to! > hold.to)
    expect(during.length).toBeGreaterThan(0)
    expect(paper.notes.filter((n) => n.from > hold.from + 0.3 && n.from < hold.to)).toEqual([])
    // The poster puts the sign over the note that was held, and not over the next one.
    expect(concert.journey.holds.map((h) => h.beat)).toEqual([8])
  })

  it('brings a section in when it is called, and forward if it was already playing', () => {
    let called = false
    const { paper, concert } = play([rest(1), beats(30)], (c, _, view) => {
      if (!called && view && view.beat > 9.2) {
        called = true
        c.cue(SECTIONS.indexOf('brass'), _)
        c.cue(SECTIONS.indexOf('low'), _)
      }
    })
    const brass = paper.notes.filter((n) => n.section === 'brass')
    expect(brass.length).toBeGreaterThan(5)
    expect(concert.journey.calls).toEqual([{ beat: 10, section: SECTIONS.indexOf('brass') }])
    expect(paper.fronts).toEqual(['low', null])
  })

  it('cuts everything at once, and starts again from the same place', () => {
    let cut: number | null = null
    const { paper, views } = play([rest(1), beats(13), rest(3), beats(8)], (c, time, view) => {
      if (cut === null && view && view.beat > 11.5) c.cut((cut = time))
    })
    expect(paper.notes.filter((n) => n.from < cut! && n.to! > cut! + 0.2)).toEqual([])
    expect(views.at(-1)!.beat).toBeGreaterThan(14)
  })

  it('can be played with the keyboard: two taps, and it follows', () => {
    const paper = new Paper()
    const concert = new Concert(paper, (t) => t)
    let taps = 0
    let view: View | null = null
    for (let time = 0; time < 12; time += 1 / 60) {
      if (time >= 1 + taps * 0.6 && taps < 14) { concert.tap(time); taps++ }
      view = concert.step({ time, baton: null, other: null })
    }
    expect(Math.round(view!.beat)).toBe(13)
    expect(view!.mood).toBe('holding')
  })
})

describe('people do other things with their hands', () => {
  const p = perform(11, () => [rest(1), beats(30)])
  const follow = (frame: (f: (typeof p.frames)[number]) => Parameters<Concert['step']>[0], manner = VISITOR) => {
    const concert = new Concert(new Paper(), (t) => t, () => null, manner)
    const views = p.frames.map((f) => concert.step(frame(f)))
    return { views, at: (time: number) => views[p.frames.findIndex((f) => f.time >= time)]! }
  }
  const baton = (f: { x: number; y: number }) => ({ x: f.x, y: f.y, fist: 0 })

  it('go to press something, and the orchestra goes on at the same tempo and volume', () => {
    const from = p.strokes[12]!.to + 0.1
    // Down to a button, two seconds there, and back.
    const { views, at } = follow((f) => {
      const away = f.time > from && f.time < from + 2.4
      return { time: f.time, baton: away ? { x: 0.5, y: 0.9, fist: 0 } : baton(f), other: null, away }
    }, { ...VISITOR, coast: 4 })
    expect(views.some((v) => v.mood === 'holding' && v.beat < 25)).toBe(false)
    expect(Math.abs(at(from + 2.3).beat - at(from).beat - 2.3 / 0.6)).toBeLessThan(1.1)
    expect(Math.abs(at(from + 2.3).level - at(from).level)).toBeLessThan(0.02)
    expect(Math.abs(at(p.strokes[26]!.to + 0.4).level - at(from).level)).toBeLessThan(0.12)
  })

  it('go away for good, and the orchestra ends the chord', () => {
    const from = p.strokes[12]!.to + 0.1
    const { at } = follow((f) => ({ time: f.time, baton: f.time > from ? null : baton(f), other: null }))
    expect(at(from + 1).mood).toBe('playing')
    expect(at(from + 5.5).mood).toBe('silent')
  })

  it('change to the keyboard in the middle, and nobody is cut', () => {
    const concert = new Concert(new Paper(), (t) => t)
    let view: View | null = null
    let next = p.strokes[12]!.to
    for (const f of p.frames) {
      const keyed = f.time > p.strokes[12]!.to - 0.01
      if (keyed && f.time >= next) { concert.tap(f.time); next += 0.6 }
      view = concert.step({ time: f.time, baton: keyed ? null : baton(f), other: null })
      expect(view.mood).not.toBe('silent')
    }
    expect(view!.beat).toBeGreaterThan(26)
  })
})

describe('in two, as Beethoven wrote it', () => {
  const paper = new Paper()
  const concert = new Concert(paper, (t) => t, () => null, VISITOR, 2)
  const p = perform(5, () => [rest(1), beats(96, 80), rest(4)])
  const views = p.frames.map((f) => concert.step({ time: f.time, baton: { x: f.x, y: f.y, fist: 0 }, other: null }))

  it('plays two quarter notes for each stroke, and the whole piece in half the strokes', () => {
    const middle = views[Math.floor(views.length / 2)]!
    expect(60 / middle.period).toBeGreaterThan(150)
    expect(60 / middle.period).toBeLessThan(170)
    expect(paper.notes).toHaveLength(ODE.sections.flatMap((s) => s.instruments).reduce((sum, i) => sum + i.written.length, 0))
    expect(views.at(-1)!.act).toBe('applause')
    expect(concert.journey.moments[5]!.beat - concert.journey.moments[4]!.beat).toBe(2)
  })
})

describe('the band', () => {
  it('releases a note when the score passes its end, not after a length in seconds', () => {
    const paper = new Paper()
    const band = new Band(paper, SECTIONS)
    band.play({ from: 0, to: 0.98, start: 1, end: 2 }, [{ section: 0, instrument: 'cello', note: [0, 1, 62] }], (t) => t)
    expect(paper.notes[0]!.to).toBeNull()
    band.play({ from: 0.98, to: 0.98, start: 2, end: 9 }, [], (t) => t)
    expect(paper.notes[0]!.to).toBeNull()
    band.play({ from: 0.98, to: 1, start: 9, end: 9.1 }, [], (t) => t)
    expect(paper.notes[0]!.to).toBeCloseTo(9.115)
  })
})
