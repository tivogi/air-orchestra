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
})
