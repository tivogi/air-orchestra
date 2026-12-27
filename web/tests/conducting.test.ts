import { describe, expect, it } from 'vitest'
import { perform, type Part } from '../src/ghost/conducting.ts'
import { listen } from '../bench/listen.ts'
import { CLUMSY, CLUMSY_BEATS, SCENES } from '../bench/scenes.ts'
import { Maestro } from '../src/gestures/maestro.ts'
import { BEGINNER, CONDUCTOR, VISITOR, timing, type Manner } from '../src/gestures/podium.ts'
import type { Frame, GestureEvent } from '../src/gestures/types.ts'

const SEEDS = [1, 2, 3, 4, 5]
const beats = (n: number, bpm: number, size?: number): Part => ({ do: 'beats', bpm: Array.from({ length: n }, () => bpm), ...(size ? { size } : {}) })

describe('the orchestra follows the hand', () => {
  it.each(Object.keys(SCENES))('plays one beat per stroke: %s', (scene) => {
    for (const seed of SEEDS) {
      const performance = perform(seed, SCENES[scene]!)
      expect(listen(performance).sounded).toHaveLength(performance.strokes.length)
    }
  })

  it('starts with a single upbeat', () => {
    const p = perform(7, () => [{ do: 'rest', seconds: 1 }, beats(1, 90), { do: 'rest', seconds: 2 }])
    const { sounded } = listen(p)
    expect(sounded).toHaveLength(1)
    expect(Math.abs(sounded[0]! - p.strokes[0]!.to - timing(VISITOR).lead)).toBeLessThan(0.12)
  })

  it('waits for as long as the hand is still', () => {
    const p = perform(3, () => [{ do: 'rest', seconds: 1 }, beats(8, 80), { do: 'rest', seconds: 6 }, beats(4, 80)])
    const { sounded } = listen(p)
    const [hold] = p.holds.filter((h) => h.from > 1.5)
    expect(sounded.filter((t) => t > hold!.from + 0.25 && t < hold!.to)).toEqual([])
    expect(sounded).toHaveLength(12)
  })

  it('stays silent in front of a hand that only rests', () => {
    expect(listen(perform(9, () => [{ do: 'rest', seconds: 40 }])).sounded).toEqual([])
  })

  it('never uses a picture that has not arrived yet', () => {
    const p = perform(4, SCENES.breathing!)
    const cut = { ...p, frames: p.frames.slice(0, 500) }
    const whole = listen(p).sounded
    const part = listen(cut).sounded
    expect(part.length).toBeGreaterThan(5)
    expect(part).toEqual(whole.slice(0, part.length))
  })

  it('gives conductors the delay they expect', () => {
    const p = perform(2, SCENES.steady!)
    const late = (manner: Manner) => {
      const off = listen(p, timing(manner)).sounded.map((t, i) => t - p.strokes[i]!.to).sort((a, b) => a - b)
      return off[off.length >> 1]!
    }
    expect(late(CONDUCTOR) - late(VISITOR)).toBeCloseTo(0.1, 1)
  })

  it('gets louder with larger strokes, and stays level inside a stroke', () => {
    const level = (size: number) => listen(perform(5, () => [{ do: 'rest', seconds: 1 }, beats(6, 90, 0.2), beats(8, 90, size)])).levels.at(-20)!.level
    expect(level(0.07)).toBeLessThan(level(0.12))
    expect(level(0.12)).toBeLessThan(level(0.22))
  })
})

describe('the orchestra keeps up with a hand that speeds up', () => {
  const rest: Part = { do: 'rest', seconds: 1.5 }
  /** Ten easy beats, and then faster by `factor` at once. `shrink` is how much smaller the gesture gets with it. */
  const hurry = (seed: number, bpm: number, factor: number, shrink = 0) => perform(seed, () => [rest, beats(10, bpm, 0.2), beats(24, bpm * factor, 0.2 * factor ** -shrink)])
  const options = timing(BEGINNER)

  it.each([1.3, 1.6, 2])('finds the new tempo in four beats: x%s', (factor) => {
    for (const seed of SEEDS) {
      const p = hurry(seed, 88, factor)
      const from = p.strokes[14]!.to
      const given = p.strokes.filter((s) => s.to > from).length
      expect(listen(p, options).sounded.filter((t) => t > from + options.lead - 0.1).length).toBeGreaterThanOrEqual(given - 1)
    }
  })

  it('goes on when blur hides the hand around every landing', () => {
    for (const seed of SEEDS) {
      const p = hurry(seed, 95, 1.7)
      const hidden = (time: number) => time > p.strokes[9]!.to && p.strokes.some((s) => Math.abs(s.to - time) < 0.045)
      const heard = listen(p, options, (time) => !hidden(time))
      const from = p.strokes[14]!.to
      const given = p.strokes.filter((s) => s.to > from).length
      expect(heard.sounded.filter((t) => t > from).length / given).toBeGreaterThan(0.9)
    }
  })

  it('survives losing the hand at the very first landing', () => {
    const p = perform(3, () => [rest, beats(12, 100, 0.2)])
    const { sounded } = listen(p, options, (time) => Math.abs(time - p.strokes[0]!.to) > 0.05)
    expect(sounded.length).toBeGreaterThan(9)
  })

  it('hardly ever stops for a hand that flickers, whichever pictures are missing', () => {
    let [waited, played] = [0, 0]
    for (let seed = 1; seed <= 60; seed++) {
      const p = hurry(seed, 70 + (seed % 30), 1 + (seed % 5) / 4)
      // Blind a third of the time, for 0.12 to 0.3 s each time: many strokes are never seen.
      const hidden = (time: number) => Math.sin(time * (7 + (seed % 11)) + seed) > 0.5
      const { sounded, waits } = listen(p, options, (time) => !hidden(time))
      const [from, to] = [p.strokes[1]!.to, p.strokes.at(-1)!.to]
      expect(sounded.every(Number.isFinite)).toBe(true)
      expect(sounded.at(-1)).toBeGreaterThan(p.strokes.at(-4)!.to)
      waited += waits.reduce((sum, w) => sum + Math.max(0, Math.min(w.to, to) - Math.max(w.from, from)), 0)
      played += to - from
    }
    expect(waited / played).toBeLessThan(0.01)
  })

  // Real conductors do it: over 829 strokes, one that takes half the time is 57 % as large.
  it('does not play softer because a faster gesture is smaller', () => {
    const late = (shrink: number, factor: number) => listen(hurry(5, 88, factor, shrink), options).levels.at(-20)!.level
    expect(late(0.8, 1.8)).toBeGreaterThan(0.4)
    // And a gesture that is small for its tempo is still soft.
    expect(late(2.4, 1.8)).toBeLessThan(0.25)
  })
})

describe('what the reviewers broke', () => {
  const rest = (seconds: number): Part => ({ do: 'rest', seconds })

  it('does not get louder when nobody asks for it', () => {
    const { levels } = listen(perform(8, () => [rest(1), beats(120, 100, 0.2)]))
    const late = levels.slice(-400).map((l) => l.level)
    expect(Math.max(...late)).toBeLessThan(0.7)
    expect(Math.min(...late)).toBeGreaterThan(0.4)
  })

  it('starts for whoever raises the hand, waits and then falls', () => {
    const p = perform(3, () => [rest(1), beats(1, 90), rest(1)])
    const top = p.strokes[0]!.from + (p.strokes[0]!.to - p.strokes[0]!.from) / 2
    const high = Math.min(...p.frames.map((f) => f.y))
    const frames = p.frames.flatMap((f) => (f.time < top ? [f] : [{ ...f, time: f.time + 1.5 }]))
    const wait = Array.from({ length: 90 }, (_, i) => ({ ...p.frames[0]!, y: high, time: top + i / 60 }))
    const all = [...frames, ...wait].sort((a, b) => a.time - b.time)
    const { sounded } = listen({ ...p, frames: all })
    expect(sounded).toHaveLength(1)
    expect(Math.abs(sounded[0]! - p.strokes[0]!.to - 1.5)).toBeLessThan(0.3)
  })

  it('sustains a chord while the hand sways a little', () => {
    const p = perform(4, () => [rest(1), beats(8, 80), { do: 'rest', seconds: 5, sway: 0.03 }, beats(4, 80)])
    const [hold] = p.holds.filter((h) => h.from > 1.5)
    expect(listen(p).sounded.filter((t) => t > hold!.from + 0.3 && t < hold!.to)).toEqual([])
  })
})

describe('for whoever never did this', () => {
  const rest = (seconds: number): Part => ({ do: 'rest', seconds })
  /** Seconds between the notes, from the third one. */
  const gaps = (sounded: number[]) => sounded.slice(3).map((t, i) => t - sounded[i + 2]!)

  it('does not leave the music hanging at each clumsy stroke', () => {
    const waits = (manner: Manner) => [...Array(20).keys()].reduce((sum, seed) => {
      const p = perform(seed + 1, CLUMSY)
      return sum + listen(p, timing(manner)).waits.filter((w) => w.from > p.strokes[1]!.to && w.from < p.strokes[CLUMSY_BEATS - 1]!.to).length
    }, 0)
    expect(waits(VISITOR)).toBeGreaterThan(2 * waits(BEGINNER))
  })

  it('a hand that stops still stops the orchestra', () => {
    for (const seed of SEEDS) {
      const p = perform(seed, () => [rest(1), beats(10, 90), rest(5), beats(4, 90)])
      const [hold] = p.holds.filter((h) => h.from > 1.5)
      const { sounded } = listen(p, timing(BEGINNER))
      expect(sounded.filter((t) => t > hold!.from + 1.6 && t < hold!.to)).toEqual([])
      expect(sounded.some((t) => t > hold!.to)).toBe(true)
    }
  })

  it('forgives two beats, not a whole phrase', () => {
    const p = perform(3, () => [rest(1), beats(10, 90), { do: 'rest', seconds: 8, sway: 0.03 }])
    const after = listen(p, timing(BEGINNER)).sounded.filter((t) => t > p.strokes[9]!.to + 0.3)
    expect(after.length).toBeLessThanOrEqual(2)
  })

  it('does not play twice the beat of a hand that arrives late', () => {
    // Every stroke at its time except one, half a beat late, and the rest after it.
    for (const seed of SEEDS) {
      const bpm = Array.from({ length: 20 }, (_, i) => (i === 10 ? 58 : 90))
      const p = perform(seed, () => [rest(1), { do: 'beats', bpm }])
      const { sounded } = listen(p, timing(BEGINNER))
      expect(Math.abs(sounded.filter((t) => t < p.strokes.at(-1)!.to + 0.3).length - 20)).toBeLessThanOrEqual(1)
      expect(Math.min(...gaps(sounded))).toBeGreaterThan(0.3)
    }
  })
})

describe('the rest of the hands', () => {
  const p = perform(6, () => [{ do: 'rest', seconds: 1 }, beats(24, 90)])
  const play = (other: (time: number) => Frame['other'], baton = (_: number) => true) => {
    const maestro = new Maestro((x) => (x < 0.33 ? 0 : x > 0.66 ? 2 : 1))
    const events: GestureEvent[] = []
    const moods: string[] = []
    let notes = 0
    for (const f of p.frames) {
      const heard = maestro.step({ time: f.time, baton: baton(f.time) ? { x: f.x, y: f.y, fist: 0 } : null, other: other(f.time) })
      events.push(...heard.events)
      moods.push(heard.mood)
      notes += heard.slices.filter((s) => Number.isInteger(s.to) && s.to > s.from).length
    }
    return { events, moods, notes }
  }

  it('cues a section once, after pointing at it for a moment', () => {
    const { events } = play((t) => (t > 4 && t < 6 ? { x: 0.1, y: 0.4, fist: 0 } : null))
    expect(events.filter((e) => e.type === 'cue')).toMatchObject([{ section: 0 }])
  })

  it('ignores a hand that crosses the picture', () => {
    const { events } = play((t) => (t > 4 && t < 4.4 ? { x: (t - 4) / 0.4, y: 0.4, fist: 0 } : null))
    expect(events.filter((e) => e.type === 'cue')).toEqual([])
  })

  it('cuts with a fist, and needs more than one uncertain picture', () => {
    expect(play((t) => (t > 5 && t < 5.05 ? { x: 0.5, y: 0.5, fist: 1 } : { x: 0.5, y: 0.5, fist: 0 })).events.some((e) => e.type === 'cut')).toBe(false)
    expect(play((t) => ({ x: 0.5, y: 0.5, fist: t > 5 && t < 6 ? 1 : 0 })).events.filter((e) => e.type === 'cut')).toHaveLength(1)
  })

  it('goes on for two seconds without the hand, and then waits for it', () => {
    const { events, notes } = play(() => null, (t) => t < 6)
    expect(events.filter((e) => e.type === 'hand_lost')).toHaveLength(1)
    const alone = p.strokes.filter((s) => s.to < 6).length
    expect(notes).toBeGreaterThanOrEqual(alone + 2)
    expect(notes).toBeLessThanOrEqual(alone + 5)
  })
})
