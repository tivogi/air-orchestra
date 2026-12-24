import { describe, expect, it } from 'vitest'
import type { View } from '../src/concert.ts'
import { Lessons, type By } from '../src/lessons.ts'
import { WORDS } from '../src/words.ts'

const view = (beat: number, more: Partial<View> = {}): View => ({ beat, period: 0.6, pulse: 1, level: 0.5, mood: 'playing', act: 'playing', awake: [], struck: [], events: [], ...more })

/** Everything said over a stretch of music, in order and without repeats. */
function said(lessons: Lessons, by: By, from: number, to: number, more: (beat: number) => Partial<View> = () => ({})): (string | null)[] {
  const out: (string | null)[] = []
  for (let beat = from; beat < to; beat += 0.25) {
    const w = lessons.next(100 + beat * 0.6, view(beat, more(beat)), by, true)
    if (w !== out.at(-1)) out.push(w)
  }
  return out
}

describe('what the page explains', () => {
  it('speaks to each person about what they have in their hands', () => {
    for (const [by, word] of [['camera', 'startCamera'], ['mouse', 'startMouse'], ['finger', 'startFinger'], ['keys', 'startKeys']] as const)
      expect(new Lessons().next(0, null, by, true)).toBe(word)
    expect(said(new Lessons(), 'keys', 0, 120).filter(Boolean)).toEqual(['biggerKeys', 'stillKeys', 'callKeys', 'biggerKeys', 'cutKeys', 'stillKeys', 'callKeys'])
  })

  it('says how to start at once, and talks about the light only after a while', () => {
    const lessons = new Lessons()
    expect(lessons.next(0, null, 'camera', false)).toBe('startCamera')
    expect(lessons.next(4, null, 'camera', false)).toBe('startCamera')
    expect(lessons.next(7, null, 'camera', false)).toBe('dark')
    expect(lessons.next(8, null, 'camera', true)).toBe('startCamera')
    expect(lessons.next(10, null, 'camera', false)).toBe('lost')
  })

  it('does not explain what somebody already did', () => {
    const lessons = new Lessons()
    lessons.learn('call')
    // They get louder on their own, and wait once.
    const words = said(lessons, 'mouse', 0, 60, (beat) => ({ level: beat < 3 ? 0.3 : 0.8, mood: beat > 10 && beat < 12 ? 'holding' : 'playing' }))
    expect(words.filter(Boolean)).toEqual(['holding'])
  })

  it('begins again for the next person', () => {
    const lessons = new Lessons()
    said(lessons, 'mouse', 0, 90)
    lessons.again()
    expect(said(lessons, 'mouse', 0, 20).filter(Boolean)).toEqual([])
    expect(said(new Lessons(), 'mouse', 0, 16).filter(Boolean)).toEqual(['bigger'])
  })

  it('has every sentence in both languages', () => {
    const empty = Object.entries(WORDS).flatMap(([l, words]) => Object.entries(words).filter(([, text]) => !text.trim()).map(([key]) => `${l} ${key}`))
    expect(empty).toEqual([])
  })
})
