import { describe, expect, it } from 'vitest'
import { Pointer } from '../src/input/pointer.ts'

const SIZE = { width: 1000, height: 1000 }

/** A mouse that has been landing at half the height of the screen. */
function conducting(): Pointer {
  const p = new Pointer()
  for (let i = 0; i < 4; i++) {
    p.move(600, 300, null, SIZE)
    p.move(600, 500, null, SIZE)
    p.landed()
  }
  return p
}

describe('a mouse is the baton, or it is on its way to a button', () => {
  it('conducts anywhere until it is known where its strokes land', () => {
    const p = new Pointer()
    p.move(500, 900, 'section', SIZE)
    expect([p.seen, p.away]).toEqual([true, false])
  })

  it('leaves the baton when it goes down to a section, and takes it back above', () => {
    const p = conducting()
    p.move(600, 800, 'section', SIZE)
    expect(p.away).toBe(true)
    p.landed()
    expect(p.away).toBe(true)
    p.move(600, 400, null, SIZE)
    expect(p.away).toBe(false)
  })

  it('keeps conducting for somebody who beats time down there', () => {
    const p = conducting()
    for (let i = 0; i < 5; i++) {
      p.move(600, 650, 'section', SIZE)
      p.move(600, 800, 'section', SIZE)
      p.landed()
    }
    expect(p.away).toBe(false)
  })

  it('never conducts over the controls of the page', () => {
    const p = new Pointer()
    p.move(900, 20, 'desk', SIZE)
    expect(p.away).toBe(true)
  })

  it('lets the keyboard take over, and a trembling table does not take it back', () => {
    const p = conducting()
    p.rest()
    p.move(610, 510, null, SIZE)
    expect(p.seen).toBe(false)
    p.move(700, 400, null, SIZE)
    expect(p.seen).toBe(true)
  })

  it('knows a drag from a click', () => {
    const p = new Pointer()
    p.press(500, 800, 'section', SIZE)
    p.move(504, 803, 'section', SIZE)
    expect(p.dragged).toBe(false)
    p.move(500, 700, 'section', SIZE)
    expect(p.dragged).toBe(true)
  })
})

describe('a finger is only there while it touches', () => {
  it('conducts while it slides and lets go when it is lifted', () => {
    const p = new Pointer(true)
    p.press(500, 500, null, SIZE)
    expect(p.seen).toBe(true)
    expect(p.y).toBeCloseTo(0.43)
    p.lift()
    expect(p.seen).toBe(false)
    p.move(500, 400, null, SIZE)
    expect(p.seen).toBe(false)
  })

  it('taps a section without beating time, and beats time over it if it slides', () => {
    const p = new Pointer(true)
    p.press(500, 800, 'section', SIZE)
    expect(p.seen).toBe(false)
    p.move(500, 700, 'section', SIZE)
    expect(p.seen).toBe(true)
  })
})
