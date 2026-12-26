import { describe, expect, it } from 'vitest'
import { Coach } from '../src/coach.ts'
import type { View } from '../src/concert.ts'
import type { By } from '../src/lesson.ts'
import { Lessons } from '../src/lessons.ts'
import { WORDS } from '../src/words.ts'

const view = (beat: number, more: Partial<View> = {}): View => ({ beat, period: 0.6, pulse: 1, level: 0.5, mood: 'playing', act: 'playing', awake: [], struck: [], events: [], ...more })
const hand = { x: 0.6, y: 0.5, fist: 0 }
const eye = { light: 0.5, span: 0.25 }

/** Everything said over a stretch of music, in order and without repeats, to whoever does not want a lesson. */
function said(lessons: Lessons, by: By, from: number, to: number, more: (beat: number) => Partial<View> = () => ({})): (string | null)[] {
  const coach = new Coach(lessons, false)
  const out: (string | null)[] = []
  for (let beat = from; beat < to; beat += 0.25) {
    const { word } = coach.next({ time: 100 + beat * 0.6, view: view(beat, more(beat)), by, baton: hand, other: null })
    if (word !== out.at(-1)) out.push(word)
  }
  return out
}

describe('what the page says after the lesson, or without it', () => {
  it('speaks to each person about what they have in their hands', () => {
    for (const [by, word] of [['camera', 'startCamera'], ['mouse', 'startMouse'], ['finger', 'startFinger'], ['keys', 'bounceKeys']] as const)
      expect(new Coach(new Lessons(), false).next({ time: 0, view: null, by, baton: null, other: null }).word).toBe(word)
    expect(said(new Lessons(), 'keys', 0, 120).filter(Boolean)).toEqual(['tipBiggerKeys', 'tipStillKeys', 'callKeys', 'tipBiggerKeys', 'tipCloseKeys', 'tipStillKeys', 'callKeys'])
  })

  it('says how to start at once, and what is wrong with the picture only after a while', () => {
    const coach = new Coach(new Lessons(), false)
    const at = (time: number, baton: typeof hand | null, light = 0.5) => coach.next({ time, view: null, by: 'camera', baton, other: null }, { ...eye, light })
    expect(at(0, null)).toMatchObject({ word: 'startCamera', lost: false })
    expect(at(3, null)).toMatchObject({ word: 'startCamera', lost: false })
    expect(at(5, null)).toMatchObject({ word: 'unseen', line: 'unseenLine', lost: true })
    expect(at(6, null, 0.05)).toMatchObject({ word: 'dark', line: 'darkLine', lost: true })
    expect(at(7, hand)).toMatchObject({ word: 'startCamera', lost: false })
    expect(at(9, null)).toMatchObject({ word: 'unseen', lost: true })
  })

  it('lets a pause be a pause, and then says how to go on', () => {
    const coach = new Coach(new Lessons(), false)
    const at = (time: number, mood: View['mood']) => coach.next({ time, view: view(9, { mood }), by: 'mouse', baton: hand, other: null })
    expect(at(1, 'holding')).toMatchObject({ word: 'holding', line: null })
    expect(at(3, 'holding')).toMatchObject({ word: 'holding', line: null })
    expect(at(4, 'holding')).toMatchObject({ word: 'holding', line: 'goMouse' })
    expect(at(4.1, 'playing').word).not.toBe('holding')
    expect(at(5, 'silent')).toMatchObject({ word: 'silent', line: 'goMouse' })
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
    expect(said(new Lessons(), 'mouse', 0, 16).filter(Boolean)).toEqual(['tipBigger'])
  })

  it('explains the example with captions, each one once', () => {
    const coach = new Coach(new Lessons(), false)
    const at = (time: number, more: Partial<View>) => coach.explain({ time, view: view(time * 2, more) }).word
    expect(at(1, {})).toBe('watchBeat')
    expect(at(7, {})).toBeNull()
    expect(at(8, { mood: 'holding' })).toBe('watchHold')
    expect(at(9, { events: [{ type: 'cue', time: 9, section: 1 }] })).toBe('watchCall')
    expect(at(20, { level: 0.9 })).toBe('watchLoud')
    expect(at(40, { level: 0.9 })).toBeNull()
  })

  it('has every sentence in both languages, and no word of the trade in the way in', () => {
    const empty = Object.entries(WORDS).flatMap(([l, words]) => Object.entries(words).filter(([, text]) => !text.trim()).map(([key]) => `${l} ${key}`))
    expect(empty).toEqual([])
    // "How it works" keeps the names that musicians use. The rest of the page is for everybody.
    const deep = /^(about|measured|musicians|exact|inTwo|behind|names|keys|credit|poster|lasted|held|called|tempo|music|code|author|signature)/
    const jargon = /puls|batuta|sección|secciones|calder|tempo|compás|anacrus|dirig|partitura de|upbeat|\bbeat|baton|section|fermata|conduct|downbeat|\bcue/i
    const found = Object.entries(WORDS).flatMap(([l, words]) => Object.entries(words).filter(([key, text]) => !deep.test(key) && jargon.test(text)).map(([key, text]) => `${l} ${key}: ${text}`))
    expect(found).toEqual([])
  })
})
