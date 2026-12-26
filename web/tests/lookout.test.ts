import { describe, expect, it } from 'vitest'
import { Lookout, type Look } from '../src/lookout.ts'
import { Random } from '../src/ghost/random.ts'

const random = new Random(5)
const noise = () => random.bell() * 0.003

/** What it says at the end of some seconds of a hand, at 30 pictures per second. */
function after(seconds: number, hand: (time: number) => { x: number; y: number } | null, more: Partial<Look> = {}, camera: Look['camera'] | null = { light: 0.5, span: 0.25 }) {
  const lookout = new Lookout()
  let said = null
  for (let time = 0; time < seconds; time += 1 / 30) {
    const at = hand(time)
    said = lookout.next({ time, baton: at && { x: at.x + noise(), y: at.y + noise(), fist: 0 }, beat: false, playing: false, ...more, ...(camera ? { camera } : {}) })
  }
  return said
}
const still = { x: 0.6, y: 0.5 }

describe('when the camera does not see the hand', () => {
  it('waits a little before saying anything', () => {
    expect(after(3, () => null)).toBeNull()
    expect(after(4.5, () => null)).toBe('unseen')
    expect(after(5, (t) => (t < 4 ? still : null))).toBeNull()
    expect(after(5.4, (t) => (t < 4 ? still : null))).toBe('unseen')
  })

  it('says what to fix: the light, the distance or the place', () => {
    expect(after(5, () => null, {}, { light: 0.05, span: 0 })).toBe('dark')
    expect(after(6, (t) => (t < 4 ? still : null), {}, { light: 0.5, span: 0.8 })).toBe('near')
    expect(after(6, (t) => (t < 4 ? { x: 0.6, y: 0.95 } : null))).toBe('edge')
  })

  it('has nothing to say about a mouse that rests', () => {
    expect(after(20, () => null, {}, null)).toBeNull()
  })
})

describe('when the hand moves and it is not a stroke', () => {
  const swing = (size: number) => (t: number) => Math.sin(t * 8) * size
  it('tells sideways from tiny', () => {
    expect(after(4, (t) => ({ x: 0.6 + swing(0.12)(t), y: 0.5 }))).toBe('sideways')
    expect(after(4, (t) => ({ x: 0.6, y: 0.5 + swing(0.018)(t) }))).toBe('tiny')
  })

  it('leaves alone whoever rests, moves away once or is being followed', () => {
    expect(after(6, () => still)).toBeNull()
    expect(after(6, (t) => ({ x: 0.4 + Math.min(0.4, t * 0.1), y: 0.5 }))).toBeNull()
    expect(after(4, (t) => ({ x: 0.6 + swing(0.12)(t), y: 0.5 }), { playing: true })).toBeNull()
    expect(after(4, (t) => ({ x: 0.6 + swing(0.12)(t), y: 0.5 }), { beat: true })).toBeNull()
  })
})
