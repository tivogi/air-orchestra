import { describe, expect, it } from 'vitest'
import { HandKeeper, type Seen } from '../src/input/assign.ts'

/** An open hand of 21 points around a place. */
function hand(x: number, y: number, side: 'left' | 'right', sure = 0.95): Seen {
  const points = Array.from({ length: 21 }, (_, i) => {
    if (i === 0) return [x, y + 0.08] as const
    const finger = Math.floor((i - 1) / 4)
    const joint = (i - 1) % 4
    return [x + (finger - 2) * 0.02, y - 0.02 - joint * 0.025] as const
  })
  return { points, side, sure }
}

describe('each hand stays itself', () => {
  it('takes the right hand as the baton, or the left one if asked', () => {
    const seen = [hand(0.3, 0.5, 'left'), hand(0.7, 0.5, 'right')]
    expect(new HandKeeper('right').next(0, seen).baton!.x).toBeCloseTo(0.7, 1)
    expect(new HandKeeper('left').next(0, seen).baton!.x).toBeCloseTo(0.3, 1)
  })

  it('survives a detector that swaps the names', () => {
    const keeper = new HandKeeper()
    for (let i = 0; i < 10; i++) keeper.next(i / 30, [hand(0.3, 0.5, 'left'), hand(0.7, 0.5, 'right')])
    const { baton, other } = keeper.next(10 / 30, [hand(0.3, 0.5, 'right'), hand(0.7, 0.5, 'left')])
    expect(baton!.x).toBeCloseTo(0.7, 1)
    expect(other!.x).toBeCloseTo(0.3, 1)
  })

  it('does not turn the only hand into the other one', () => {
    const keeper = new HandKeeper()
    for (let i = 0; i < 10; i++) keeper.next(i / 30, [hand(0.7, 0.5, 'right')])
    expect(keeper.next(10 / 30, [hand(0.7, 0.52, 'left', 0.6)]).baton).not.toBeNull()
  })

  it('gives the baton to whoever starts with the other hand', () => {
    const keeper = new HandKeeper('right')
    const at = (time: number) => keeper.next(time, [hand(0.3, 0.5, 'left')])
    expect(at(0).baton).toBeNull()
    at(0.3)
    expect(at(0.45).baton!.x).toBeCloseTo(0.3, 1)
    // The right hand arrives later and is the free one.
    const both = keeper.next(0.5, [hand(0.7, 0.5, 'right'), hand(0.3, 0.5, 'left')])
    expect(both.baton!.x).toBeCloseTo(0.3, 1)
    expect(keeper.side).toBe('left')
  })

  it('does not let the free hand conduct when the baton leaves the picture for a moment', () => {
    const keeper = new HandKeeper('right')
    keeper.next(0, [hand(0.7, 0.5, 'right'), hand(0.3, 0.5, 'left')])
    for (let t = 0.1; t < 2.3; t += 0.1) expect(keeper.next(t, [hand(0.3, 0.5, 'left')]).baton).toBeNull()
    expect(keeper.next(2.4, [hand(0.72, 0.5, 'right'), hand(0.3, 0.5, 'left')]).baton!.x).toBeCloseTo(0.72, 1)
  })
})
