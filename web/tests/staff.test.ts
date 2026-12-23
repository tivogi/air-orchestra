import { describe, expect, it } from 'vitest'
import { Staff } from '../src/stage/staff.ts'

const gap = (staff: Staff) => {
  let least = Infinity
  for (let x = 0; x <= 1; x += 0.01) for (let line = 0; line < 4; line++) least = Math.min(least, 1 + staff.at(line + 1, x) - staff.at(line, x))
  return least
}

describe('the staff', () => {
  it('never lets two lines touch, whatever the hands do', () => {
    const staff = new Staff()
    let least = Infinity
    for (let i = 0; i < 900; i++) {
      staff.advance(1 / 60, [{ x: 0.5 + 0.4 * Math.sin(i / 9), height: 4 * Math.sin(i / 5), force: 1 }, { x: 0.3, height: -2, force: 1 }])
      if (i % 25 === 0) staff.pluck(Math.random(), 0.25)
      least = Math.min(least, gap(staff))
    }
    expect(least).toBeGreaterThan(0.4)
  })

  it('rests when it is left alone', () => {
    const staff = new Staff()
    staff.pluck(0.5, 0.3)
    for (let i = 0; i < 600; i++) staff.advance(1 / 60, [])
    expect(Math.abs(staff.at(2, 0.5))).toBeLessThan(0.02)
  })

  it('moves the same on a slow screen and on a fast one', () => {
    const run = (fps: number) => {
      const staff = new Staff()
      staff.pluck(0.4, 0.2)
      for (let i = 0; i < fps / 2; i++) staff.advance(1 / fps, [{ x: 0.6, height: 1, force: 1 }])
      return staff.at(2, 0.6)
    }
    expect(run(30)).toBeCloseTo(run(120), 1)
  })
})
