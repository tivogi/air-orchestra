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

  // Blur turns a fast hand around: in our films the name was wrong for up to 7 pictures, and very sure of itself.
  it('keeps the baton in a fast hand, whatever the detector calls it', () => {
    const keeper = new HandKeeper()
    for (let i = 0; i < 10; i++) keeper.next(i / 30, [hand(0.7, 0.7, 'right')])
    for (let i = 10; i < 17; i++) expect(keeper.next(i / 30, [hand(0.7, i % 2 ? 0.7 : 0.4, 'left', 0.99)]).baton).not.toBeNull()
  })

  it('finds a fast hand again after losing it for a moment', () => {
    const keeper = new HandKeeper()
    keeper.next(0, [hand(0.3, 0.5, 'left'), hand(0.7, 0.75, 'right')])
    for (const t of [0.033, 0.066, 0.1]) expect(keeper.next(t, [hand(0.3, 0.5, 'left')]).baton).toBeNull()
    expect(keeper.next(0.133, [hand(0.68, 0.4, 'left', 0.99)]).baton!.x).toBeCloseTo(0.68, 1)
  })

  it('does not swap two hands when one of them moves fast', () => {
    const keeper = new HandKeeper()
    keeper.next(0, [hand(0.3, 0.5, 'left'), hand(0.7, 0.75, 'right')])
    expect(keeper.next(0.033, [hand(0.3, 0.5, 'right', 0.99), hand(0.7, 0.4, 'left', 0.99)]).baton!.x).toBeCloseTo(0.7, 1)
  })

  it('believes a name that insists: one hand left and the other one came', () => {
    const keeper = new HandKeeper()
    for (let i = 0; i < 10; i++) keeper.next(i / 30, [hand(0.7, 0.5, 'right')])
    let last = keeper.next(0.4, [hand(0.3, 0.5, 'left')])
    for (let t = 0.43; t < 1.2; t += 0.033) last = keeper.next(t, [hand(0.3, 0.5, 'left')])
    expect(last.other).not.toBeNull()
    expect(last.baton).toBeNull()
  })

  /** Up and down between two heights, `bpm` times a minute. */
  const beating = (time: number, bpm: number, low = 0.75, high = 0.45) => low - (low - high) * Math.abs(Math.sin((time * bpm * Math.PI) / 60))

  it('gives the baton to the hand that beats time, not to the one that rests in the lap', () => {
    const keeper = new HandKeeper('right')
    let taken = 0
    for (let i = 0; i < 150; i++) {
      const t = i / 30
      // The detector calls "right" the hand that rests.
      const now = keeper.next(t, [hand(0.35, beating(t, 120), 'left'), hand(0.66, 0.93, 'right')])
      if (now.taken) taken++
      if (t > 1.8) expect(now.baton!.x).toBeCloseTo(0.35, 1)
    }
    expect(taken).toBe(1)
    expect(keeper.side).toBe('left')
  })

  it('leaves the baton where it is when both hands beat, or when the free one only points', () => {
    const both = new HandKeeper('right')
    const pointing = new HandKeeper('right')
    for (let i = 0; i < 240; i++) {
      const t = i / 30
      expect(both.next(t, [hand(0.3, beating(t, 90), 'left'), hand(0.7, beating(t, 90), 'right')]).baton!.x).toBeCloseTo(0.7, 1)
      // Three seconds with the hand up, and down again.
      const up = t % 4 > 0.8 && t % 4 < 3.4
      expect(pointing.next(t, [hand(0.3, up ? 0.3 : 0.7, 'left'), hand(0.7, 0.6, 'right')]).baton!.x).toBeCloseTo(0.7, 1)
    }
  })
})
