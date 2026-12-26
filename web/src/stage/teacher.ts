import type { By, Step } from '../lesson.ts'
import { BRONZE, FELT, HALL } from './colours.ts'
import { glove } from './gloves.ts'

/** What the pale hand shows. It is imitated, so it has to look like what the person has to do. */
export interface Showing {
  step: Step
  by: By
  /** Seconds since it started. */
  since: number
  /** They are already doing it: the hand that shows steps back. */
  begun: boolean
}

/** Where it stands: on the lines, to the left of the music. */
export interface Place { x: number; floor: number; gap: number; size: number }

type G = CanvasRenderingContext2D

/** Where the hand is: how high, from 0 to 1, how large the movement is, in spaces of the staff, and which one of two shapes. */
interface Pose { lift: number; hop: number; fist: boolean }

const hop = (part: number) => 4 * part * (1 - part)

/** One gesture that repeats. Every one starts with the hand up. */
export function pose(step: Step, t: number): Pose {
  /** Bounces one after the other, each with its length and its size. The last one may wait. */
  const bounces = (list: [number, number][], rest = 0): Pose => {
    let left = t % (list.reduce((sum, [length]) => sum + length, 0) + rest)
    for (const [i, [length, size]] of list.entries()) {
      const part = left / length
      // Down from its own height, and up to the height of the next one.
      if (part < 1) return { lift: hop((part + 0.5) % 1), hop: part < 0.5 ? size : list[(i + 1) % list.length]![1], fist: false }
      left -= length
    }
    return { lift: 1, hop: list[0]![1], fist: false }
  }
  switch (step) {
    case 'show': return { lift: Math.min(1, (t % 3) / 0.45) ** 0.5, hop: 1.6, fist: false }
    case 'bounce': return bounces([[0.78, 1.7]])
    case 'faster': return bounces([[0.8, 1.7], [0.8, 1.7], [0.42, 1.7], [0.42, 1.7], [0.42, 1.7], [0.42, 1.7]])
    case 'slower': return bounces([[0.42, 1.7], [0.42, 1.7], [0.42, 1.7], [0.9, 1.7], [0.9, 1.7]])
    case 'bigger': return bounces([[0.7, 0.8], [0.7, 0.8], [0.7, 2.6], [0.7, 2.6]])
    case 'smaller': return bounces([[0.7, 2.6], [0.7, 2.6], [0.7, 0.8], [0.7, 0.8]])
    case 'still': return bounces([[0.7, 1.7], [0.7, 1.7]], 2.2)
    case 'close': return { lift: 0.6, hop: 1.6, fist: t % 2.2 > 1 }
  }
}

/** Without movement, the hand and an arrow say the same. */
const ARROW: Partial<Record<Step, number>> = { bounce: 1.5, faster: 1.5, slower: 1.5, bigger: 2.6, smaller: 0.8 }
const KEY: Partial<Record<Step, string>> = { bigger: '↑', smaller: '↓', close: 'C' }

export function teach(g: G, { x, floor, gap, size }: Place, showing: Showing, calm: boolean): void {
  const { step, by, since } = showing
  const still = calm ? { lift: 1, hop: 1.7, fist: step === 'close' } : pose(step, since)
  const r = gap * 0.42
  const high = still.lift * still.hop * gap
  if (by === 'keys') return keys(g, { x, floor, gap, size }, step, calm ? 1 : still.lift, r, high)
  if (step !== 'show' && step !== 'close') ball(g, x, floor - r - high, r, FELT)
  const y = floor - (step === 'show' || step === 'close' ? gap * 0.6 : 2 * r) - high - size * HOLD
  glove(g, x, y, size, still.fist ? 'fist' : 'open', step === 'close')
  if (calm && ARROW[step]) arrow(g, x - size * 0.75, floor - r, gap * ARROW[step]!, gap)
}

/** From the point where a glove is drawn to the end of its cuff, in hands. */
const HOLD = 0.9

export function ball(g: G, x: number, y: number, r: number, colour: string): void {
  g.fillStyle = HALL
  g.beginPath()
  g.arc(x, y, r + Math.max(1.5, r * 0.16), 0, 7)
  g.fill()
  g.fillStyle = colour
  g.beginPath()
  g.arc(x, y, r, 0, 7)
  g.fill()
}

/** A key goes down and the ball goes up. */
function keys(g: G, { x, floor, gap, size }: Place, step: Step, lift: number, r: number, high: number): void {
  const name = KEY[step]
  const wide = name ? gap * 1.5 : gap * 4.6
  const tall = gap * 1.35
  // It is pressed when the ball touches it. When there is nothing to press, it rests.
  const down = lift < 0.3 && step !== 'still' ? tall * 0.16 : 0
  const top = floor - tall - gap * 0.35 + down
  g.fillStyle = HALL
  g.strokeStyle = FELT
  g.lineWidth = Math.max(1.5, gap * 0.07)
  g.beginPath()
  g.roundRect(x - wide / 2, top, wide, tall - down, gap * 0.22)
  g.fill()
  g.stroke()
  if (name) {
    g.fillStyle = FELT
    g.font = `700 ${tall * 0.72}px "Alegreya Sans", sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(name, x, top + (tall - down) * 0.54)
    g.textAlign = 'left'
    g.textBaseline = 'alphabetic'
  }
  if (step !== 'close') ball(g, x, Math.min(top - r, floor - size * 0.2) - high, r, FELT)
}

function arrow(g: G, x: number, floor: number, length: number, gap: number): void {
  g.strokeStyle = FELT
  g.lineWidth = Math.max(1.5, gap * 0.09)
  g.lineCap = g.lineJoin = 'round'
  const head = gap * 0.32
  g.beginPath()
  g.moveTo(x, floor)
  g.lineTo(x, floor - length)
  for (const [y, side] of [[floor, -1], [floor - length, 1]] as const) {
    g.moveTo(x - head, y + side * head)
    g.lineTo(x, y)
    g.lineTo(x + head, y + side * head)
  }
  g.stroke()
}

/** Where to stand: a person inside the picture of the camera, with room for both hands. */
export function framing(g: G, { x, floor, gap }: Place, wide: number): void {
  const w = wide
  const h = w * 0.72
  const top = floor - gap * 0.4 - h
  g.lineWidth = Math.max(1.5, gap * 0.07)
  g.fillStyle = HALL
  g.strokeStyle = FELT
  g.beginPath()
  g.roundRect(x - w / 2, top, w, h, gap * 0.2)
  g.fill()
  g.save()
  g.clip()
  g.beginPath()
  g.arc(x, top + h * 0.38, h * 0.15, 0, 7)
  g.stroke()
  g.beginPath()
  g.ellipse(x, top + h * 1.12, w * 0.27, h * 0.52, 0, Math.PI, 0)
  g.stroke()
  g.restore()
  glove(g, x - w * 0.33, top + h * 0.5, h * 0.3, 'open', true)
  glove(g, x + w * 0.33, top + h * 0.5, h * 0.3, 'open', false)
  g.strokeStyle = FELT
  g.beginPath()
  g.roundRect(x - w / 2, top, w, h, gap * 0.2)
  g.stroke()
}

/** A beat was caught: a ring leaves the tip of the baton. */
export function caught(g: G, x: number, y: number, size: number, age: number, calm: boolean): void {
  g.globalAlpha = (1 - age) * 0.95
  g.strokeStyle = BRONZE
  g.lineWidth = Math.max(1.5, size * 0.045 * (1 - age * 0.6))
  g.beginPath()
  g.arc(x, y, size * (calm ? 0.2 : 0.1 + 0.24 * (1 - (1 - age) ** 2)), 0, 7)
  g.stroke()
  g.globalAlpha = 1
}
