import type { Frame, Hand } from '../gestures/types.ts'
import { SECTIONS } from '../score/score.ts'
import { perform, type Part, type Performance } from './conducting.ts'

/**
 * Someone who conducts for those who only want to look. It is not a recording
 * of the sound: it moves two hands, and everything else follows them, exactly
 * as with a person.
 */
export class Ghost {
  private readonly show: Performance
  private readonly points: { from: number; to: number; section: number }[]
  private next = 0
  private hand: Hand = { x: 0.7, y: 0.5, fist: 0 }
  private readonly place: (section: number) => { x: number; y: number }

  constructor(place: (section: number) => { x: number; y: number }) {
    this.place = place
    const line = (n: number, from: number, to: number) => Array.from({ length: n }, (_, i) => from + ((to - from) * i) / Math.max(1, n - 1))
    const beats = (n: number, bpm: [number, number], size: [number, number]): Part => ({ do: 'beats', bpm: line(n, ...bpm), size: line(n, ...size) })
    this.show = perform(21, () => [
      { do: 'rest', seconds: 1.6 },
      beats(29, [92, 96], [0.1, 0.13]), beats(4, [90, 72], [0.13, 0.1]), { do: 'rest', seconds: 2.4 },
      beats(31, [98, 104], [0.13, 0.17]), beats(28, [104, 108], [0.17, 0.2]), beats(4, [102, 84], [0.21, 0.27]),
      beats(32, [112, 118], [0.3, 0.32]), beats(24, [116, 112], [0.2, 0.3]), beats(4, [104, 78], [0.31, 0.33]), { do: 'rest', seconds: 2.6 },
      beats(26, [112, 116], [0.3, 0.33]), beats(9, [108, 66], [0.33, 0.36]), { do: 'rest', seconds: 3.4 },
    ], { fps: 60, noise: 0.0012, lost: 0 })
    const at = (beat: number) => this.show.strokes[beat]?.to ?? this.show.end
    const call = (beat: number, name: string) => ({ from: at(beat) - 1.5, to: at(beat) + 0.5, section: SECTIONS.indexOf(name as never) })
    this.points = [call(20, 'violins'), call(62, 'winds'), call(94, 'brass'), call(97, 'drums'), call(130, 'low')]
  }

  get over(): boolean {
    return this.next >= this.show.frames.length
  }

  /** The hands at a moment, in seconds since the start. */
  at(time: number): Frame {
    while (!this.over && this.show.frames[this.next]!.time <= time) this.next++
    const frame = this.show.frames[Math.max(0, this.next - 1)]!
    const stroke = this.show.strokes.findIndex((s) => s.to > time)
    const count = stroke < 0 ? 0 : stroke
    // Down, inwards, outwards and up, as a bar of four is conducted.
    const side = [0, -0.05, 0.055, 0.01]
    const s = this.show.strokes[count]
    const part = s && time > s.from ? (time - s.from) / (s.to - s.from) : 0
    const ease = part * part * (3 - 2 * part)
    const x = 0.7 + side[(count + 3) % 4]! * (1 - ease) + side[count % 4]! * ease
    const last = this.show.strokes.at(-1)!.to
    let other: Frame['other'] = null
    const point = this.points.find((p) => time > p.from && time < p.to)
    if (point) other = { ...this.place(point.section), fist: 0 }
    if (time > last + 1.2) other = { x: 0.36, y: 0.44, fist: time > last + 2.3 ? 1 : 0 }
    if (other) {
      this.hand.x += (other.x - this.hand.x) * 0.14
      this.hand.y += (other.y - this.hand.y) * 0.14
      this.hand.fist = other.fist
    } else this.hand = { x: 0.36, y: 0.6, fist: 0 }
    return { time, baton: { x, y: frame.y - 0.12, fist: 0 }, other: other ? { ...this.hand } : null }
  }
}
