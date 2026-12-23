import type { View } from '../concert.ts'
import type { Hand } from '../gestures/types.ts'
import { ODE, SECTIONS } from '../score/score.ts'
import { BRONZE, FELT, HALL, PAST, VELVET } from './colours.ts'
import { TIP, glove } from './gloves.ts'
import { FOOT, portrait } from './instruments.ts'
import { DYNAMICS, SIGN, TUNE } from './notation.ts'
import { Staff, type Pull } from './staff.ts'

/** Middle of each section on the stage, from left to right, as in a real orchestra. */
const SEATS: Record<string, number> = { violins: 0.115, winds: 0.31, drums: 0.5, brass: 0.7, low: 0.89 }
/** On an upright screen they sit in two rows: strings in front, winds and drums behind. */
const ROWS: Record<string, { x: number; front: boolean; size: number }> = {
  violins: { x: 0.27, front: true, size: 0.94 }, winds: { x: 0.18, front: false, size: 1 }, drums: { x: 0.49, front: false, size: 0.8 },
  brass: { x: 0.8, front: false, size: 0.76 }, low: { x: 0.73, front: true, size: 0.96 },
}
const SIZES: Record<string, number> = { violins: 1, winds: 1, drums: 0.82, brass: 0.92, low: 1.02 }

export interface Cast {
  /** On the screen, from 0 to 1. Null when there is no such hand. */
  baton: Hand | null
  other: Hand | null
  /** The one who conducts holds the baton in the left hand. */
  left: boolean
}

/** Where a section stands: the middle of its feet and its height, in pixels. */
interface Stand { x: number; foot: number; height: number }

export interface Layout { W: number; H: number; gap: number; middle: number; now: number; floor: number; height: number; tall: boolean; low: boolean; stands: Stand[] }

/** Draws the hall. It decides nothing: everything it shows comes from the concert. */
export class Scene {
  private readonly canvas: HTMLCanvasElement
  private readonly g: CanvasRenderingContext2D
  private readonly staff = new Staff()
  private readonly calm: boolean
  private sharp = 1
  private pictures = new Map<string, { awake: HTMLCanvasElement; asleep: HTMLCanvasElement }>()
  private readonly wake = SECTIONS.map(() => 0)
  private readonly beatOf = SECTIONS.map(() => 0)
  private trail: { x: number; y: number; time: number }[] = []
  private spread = 0
  private hold = 0
  private mark = 2
  private last = 0
  private gloves = { baton: 0, other: 0 }
  private shown = { baton: { x: 0.7, y: 0.4, fist: 0 }, other: { x: 0.35, y: 0.6, fist: 0 } }
  /** In a performance there is no title, so the staff goes up and leaves room for the dynamics. */
  private lift = 0
  /** Before the performance the page leaves this band free for the orchestra. */
  private free = { from: 0, to: Infinity }
  /** Share of the staff already drawn while the recordings arrive. */
  ready = 1
  layout!: Layout

  constructor(canvas: HTMLCanvasElement, calm: boolean) {
    this.canvas = canvas
    this.g = canvas.getContext('2d', { alpha: false })!
    this.calm = calm
    this.resize()
  }

  resize(): void {
    const W = innerWidth
    const H = innerHeight
    const tall = H > W * 1.05
    const low = H < 520 && !tall
    const gap = tall ? Math.min(H * 0.03, W * 0.05) : Math.min(H * (low ? 0.05 : 0.042), W * 0.032)
    const floor = tall ? H * 0.6 : H * (low ? 0.63 : 0.66)
    this.sharp = Math.min(devicePixelRatio || 1, 2)
    this.canvas.width = Math.round(W * this.sharp)
    this.canvas.height = Math.round(H * this.sharp)
    const height = Math.min(H * (tall ? 0.17 : low ? 0.25 : 0.265), W * (tall ? 0.34 : 0.21))
    const stands = SECTIONS.map((id) => {
      const x = SEATS[id]!
      if (!tall) return { x: W * x, foot: floor + (H - floor) * 0.74 - Math.cos((x - 0.5) * 3) * H * 0.02, height: height * SIZES[id]! }
      return { x: W * ROWS[id]!.x, foot: floor + (H - floor) * (ROWS[id]!.front ? 0.8 : 0.24), height: height * ROWS[id]!.size }
    })
    this.layout = {
      W, H, gap, tall, low, floor, height, stands,
      middle: tall ? H * 0.35 : H * (low ? 0.36 : 0.41),
      now: Math.max(gap * 8.6, W * (tall ? 0.38 : 0.36)),
    }
    this.pictures.clear()
    SECTIONS.forEach((id, i) => {
      const { height } = stands[i]!
      this.pictures.set(id, { awake: portrait(id, height, true, this.sharp), asleep: portrait(id, height, false, this.sharp) })
    })
  }

  /** The words of the first screen take this much, so the orchestra waits in between. */
  leaveRoom(from: number, to: number): void {
    this.free = { from, to }
  }

  /** Where a section is now: between its place in the first screen and its place in the performance. */
  private standing(i: number): Stand {
    const { W, tall, stands } = this.layout
    const play = stands[i]!
    if (this.lift > 0.995) return play
    const foot = Math.min(play.foot, this.free.to - 4)
    const height = tall ? Math.max(0, Math.min(W * 0.2, (this.free.to - this.free.from) * 0.8)) * SIZES[SECTIONS[i]!]! : play.height
    const wait = { x: tall ? W * SEATS[SECTIONS[i]!]! : play.x, foot: tall ? this.free.to - 10 : foot, height: height < 44 ? 0 : height }
    const mix = (a: number, b: number) => a + (b - a) * this.lift
    return { x: mix(wait.x, play.x), foot: mix(wait.foot, play.foot), height: mix(wait.height, play.height) }
  }

  /** The middle of a section, from 0 to 1. */
  aim = (i: number): { x: number; y: number } => {
    const { W, H, stands } = this.layout
    return { x: stands[i]!.x / W, y: (stands[i]!.foot - stands[i]!.height * 0.5) / H }
  }

  /** Which section is at a point of the screen, or null above the stage. */
  sectionAt = (x: number, y: number): number | null => {
    const { W, H, floor, height, tall } = this.layout
    if (y * H < floor - height * 0.35) return null
    const far = SECTIONS.map((_, i) => {
      const middle = this.aim(i)
      return Math.hypot((middle.x - x) * W, tall ? (middle.y - y) * H : 0)
    })
    return far.indexOf(Math.min(...far))
  }

  draw(now: number, view: View | null, cast: Cast): void {
    const { g } = this
    const { W, H, gap } = this.layout
    const seconds = Math.min(0.1, Math.max(0, now - this.last))
    this.last = now
    const level = view?.level ?? 0.35
    this.follow(cast, seconds)
    this.lift += ((view ? 1 : 0) - this.lift) * (1 - Math.exp(-seconds / 0.18))
    const { tall, low } = this.layout
    this.layout.middle = H * (tall ? 0.35 : (low ? 0.36 : 0.41) - (low ? 0 : 0.06) * this.lift)
    const pulls: Pull[] = []
    const size = this.gloveSize()
    const side = cast.left ? -1 : 1
    if (this.gloves.baton > 0.05) {
      const { x, y } = this.shown.baton
      pulls.push({ x: x + (TIP.x * size * side) / W * 0.6, height: (this.layout.middle - y * H - TIP.y * size * 0.5) / gap, force: this.gloves.baton * 0.9 })
    }
    for (const event of view?.events ?? []) if (event.type === 'beat' && !this.calm) this.staff.pluck(pulls[0]?.x ?? 0.4, -0.05 - level * 0.13)
    view?.struck.forEach((hit, i) => {
      if (!hit) return
      this.beatOf[i] = 1
      if (!this.calm) this.staff.pluck(this.aim(i).x, (0.008 + level * 0.03) * (i % 2 ? 1 : -1), 0.05)
    })
    this.staff.advance(seconds, pulls)

    g.setTransform(this.sharp, 0, 0, this.sharp, 0, 0)
    g.fillStyle = HALL
    g.fillRect(0, 0, W, H)
    this.drawFloor()
    this.drawOrchestra(view, level, seconds)
    this.drawStaff(view, level, seconds)
    this.drawTrail(now, cast, size, side)
    if (this.gloves.other > 0.02) {
      const { x, y, fist } = this.shown.other
      g.globalAlpha = this.gloves.other
      glove(g, x * W, y * H, size, fist > 0.5 ? 'fist' : 'open', !cast.left)
      g.globalAlpha = 1
    }
    if (this.gloves.baton > 0.02) {
      g.globalAlpha = this.gloves.baton
      glove(g, this.shown.baton.x * W, this.shown.baton.y * H, size, 'baton', cast.left)
      g.globalAlpha = 1
    }
  }

  private gloveSize(): number {
    const { W, H, tall } = this.layout
    return tall ? Math.min(H * 0.1, W * 0.2) : Math.min(H * 0.128, W * 0.085)
  }

  private follow(cast: Cast, seconds: number): void {
    for (const who of ['baton', 'other'] as const) {
      const hand = cast[who]
      this.gloves[who] += ((hand ? 1 : 0) - this.gloves[who]) * (1 - Math.exp(-seconds / 0.12))
      if (!hand) continue
      const near = this.gloves[who] < 0.1 ? 1 : 1 - Math.exp(-seconds / 0.028)
      const shown = this.shown[who]
      shown.x += (hand.x - shown.x) * near
      shown.y += (hand.y - shown.y) * near
      shown.fist = hand.fist
    }
  }

  private drawFloor(): void {
    const { g } = this
    const { W, H, floor } = this.layout
    g.fillStyle = VELVET
    g.beginPath()
    g.moveTo(0, floor + H * 0.045)
    g.quadraticCurveTo(W / 2, floor - H * 0.045, W, floor + H * 0.045)
    g.lineTo(W, H)
    g.lineTo(0, H)
    g.fill()
  }

  private drawOrchestra(view: View | null, level: number, seconds: number): void {
    const { g } = this
    // The front row is drawn last, because it is nearer.
    const order = SECTIONS.map((_, i) => i).sort((a, b) => this.layout.stands[a]!.foot - this.layout.stands[b]!.foot)
    for (const i of order) {
      const id = SECTIONS[i]!
      const awake = view ? view.awake[i]! : false
      this.wake[i]! += ((awake ? 1 : 0) - this.wake[i]!) * (1 - Math.exp(-seconds / 0.09))
      this.beatOf[i]! *= Math.exp(-seconds / 0.16)
      const w = this.wake[i]!
      const { x, foot, height: h } = this.standing(i)
      if (h < 8) continue
      const grow = 1 + (this.calm ? 0 : this.beatOf[i]! * (0.012 + level * 0.05) * w)
      const { awake: lit, asleep } = this.pictures.get(id)!
      const box = (picture: HTMLCanvasElement, alpha: number) => {
        if (alpha <= 0.01) return
        g.globalAlpha = alpha
        g.drawImage(picture, x - h * FOOT.x * grow, foot - h * FOOT.y * grow, h * FOOT.width * grow, h * FOOT.height * grow)
      }
      box(asleep, 1 - w)
      box(lit, w)
      g.globalAlpha = 1
    }
  }

  /** From the left edge of the staff to x, as a share of the width. */
  private y(place: number, x: number): number {
    const { W, middle, gap } = this.layout
    return middle + (2 - place / 2) * gap - this.staff.between(place, x / W) * gap
  }

  private sign(text: string, x: number, y: number, size: number, colour: string): void {
    this.g.font = `${size}px Bravura`
    this.g.fillStyle = colour
    this.g.fillText(text, x, y)
  }

  private drawStaff(view: View | null, level: number, seconds: number): void {
    const { g } = this
    const { W, gap, middle, now, tall, low } = this.layout
    const end = W * this.ready
    g.strokeStyle = FELT
    g.lineJoin = 'round'
    g.lineWidth = Math.max(1.2, gap * (0.035 + level * 0.085))
    for (let line = 0; line < 5; line++) {
      g.beginPath()
      for (let x = 0; x <= end + 1; x += Math.max(4, W / 220)) {
        const y = middle + (2 - line) * gap - this.staff.at(line, x / W) * gap
        if (x) g.lineTo(x, y)
        else g.moveTo(x, y)
      }
      g.stroke()
    }
    const em = gap * 4
    let x = Math.max(12, W * 0.018)
    this.sign(SIGN.clef, x, this.y(2, x + gap), em, FELT)
    x += gap * 3
    for (const place of [8, 5]) {
      this.sign(SIGN.sharp, x, this.y(place, x), em, FELT)
      x += gap * 1.02
    }
    if (!tall) {
      x += gap * 0.25
      this.sign(SIGN.common, x, this.y(4, x + gap), em, FELT)
      x += gap * 1.7
    }
    const left = x + gap * 0.5

    // One beat is as wide as it is long: slow down and the notes move apart.
    const period = view?.period ?? 0.6
    const goal = gap * Math.max(3.8, Math.min(8.4, 5.4 * (period / 0.62))) * (tall ? 0.86 : 1)
    this.spread = this.spread ? this.spread + (goal - this.spread) * (1 - Math.exp(-seconds / 0.35)) : goal
    const beat = view ? Math.max(view.beat, 0) : 0
    const place = (at: number) => now + (at - beat) * this.spread
    this.drawBars(place, left)
    this.drawNotes(place, left, beat, em, view !== null)
    this.drawHold(view, em, seconds)
    if (view && view.act === 'playing' && view.mood !== 'waiting' && view.mood !== 'preparing') {
      const want = level * 5.999
      if (Math.abs(want - this.mark - 0.5) > 0.62) this.mark = Math.floor(want)
      this.sign(DYNAMICS[this.mark]!, now + gap * (low ? 1.4 : -0.6), middle + gap * (tall ? 5.1 : 4.75), em * 0.86, FELT)
    }
  }

  private drawBars(place: (at: number) => number, left: number): void {
    const { g } = this
    const { W, gap } = this.layout
    g.strokeStyle = FELT
    for (let at = 0; at <= ODE.beats; at += 4) {
      const x = place(at) - gap * 1.15
      if (at === 0 || x < left || x > W + 20) continue
      const last = at === ODE.beats
      g.lineWidth = Math.max(1.2, gap * 0.05)
      const line = (dx: number) => {
        g.beginPath()
        g.moveTo(x + dx, this.y(0, x))
        g.lineTo(x + dx, this.y(8, x))
        g.stroke()
      }
      line(last ? -gap * 0.7 : 0)
      if (last) {
        g.lineWidth = gap * 0.4
        line(0)
      }
    }
  }

  private drawNotes(place: (at: number) => number, left: number, beat: number, em: number, started: boolean): void {
    const { g } = this
    const { W, gap } = this.layout
    TUNE.forEach((note, i) => {
      const x = place(note.at)
      if (x < left || x > W + 60) return
      const sounding = started && beat >= note.at - 0.04 && beat < note.at + note.length - 0.04
      const past = started && beat >= note.at + note.length - 0.04
      const colour = sounding ? BRONZE : past ? PAST : FELT
      g.globalAlpha = Math.min(1, (x - left) / (gap * 2.2))
      const y = this.y(note.place, x)
      const size = em * (sounding ? 1.14 : 1)
      const head = gap * (note.length >= 2 ? 1.18 : 1.16) * (size / em)
      g.strokeStyle = colour
      g.lineWidth = Math.max(1.2, gap * 0.1)
      for (let ledger = -2; ledger >= note.place; ledger -= 2) {
        g.beginPath()
        g.moveTo(x - gap * 0.42, this.y(0, x) - ledger * gap * 0.5)
        g.lineTo(x + head + gap * 0.42, this.y(0, x) - ledger * gap * 0.5)
        g.stroke()
      }
      const drop = note.place < 0 ? this.y(0, x) - note.place * gap * 0.5 : y
      this.sign(note.length >= 2 ? SIGN.half : SIGN.black, x, drop, size, colour)
      const stem = x + head - g.lineWidth / 2
      const top = drop - gap * 3.4
      const next = TUNE[i + 1]
      g.beginPath()
      g.moveTo(stem, drop - gap * 0.16)
      g.lineTo(stem, top)
      g.stroke()
      if (note.length === 0.5 && !note.beam && !note.beamed) this.sign(SIGN.flag, stem - g.lineWidth / 2, top, em, colour)
      if (note.beam && next) {
        const x2 = place(next.at)
        const top2 = this.y(next.place, x2) - gap * 3.4
        g.fillStyle = colour
        g.beginPath()
        g.moveTo(stem - g.lineWidth / 2, top)
        g.lineTo(x2 + gap * 1.16, top2)
        g.lineTo(x2 + gap * 1.16, top2 + gap * 0.5)
        g.lineTo(stem - g.lineWidth / 2, top + gap * 0.5)
        g.fill()
      }
      if (note.length === 1.5) this.sign(SIGN.dot, x + gap * 1.65, y - (note.place % 2 ? 0 : gap * 0.5), em, colour)
      if (note.tied && next) {
        const x2 = place(next.at)
        g.lineWidth = Math.max(1.2, gap * 0.1)
        g.beginPath()
        g.moveTo(x + gap * 0.9, drop + gap * 0.75)
        g.quadraticCurveTo((x + x2) / 2 + gap * 0.6, drop + gap * 1.7, x2 + gap * 0.3, drop + gap * 0.75)
        g.stroke()
      }
    })
    g.globalAlpha = 1
  }

  /** The orchestra is waiting for the hand: the sign that says so in any score. */
  private drawHold(view: View | null, em: number, seconds: number): void {
    const holding = view?.mood === 'holding' && view.act === 'playing'
    this.hold += ((holding ? 1 : 0) - this.hold) * (1 - Math.exp(-seconds / (holding ? 0.16 : 0.07)))
    if (this.hold < 0.02 || !view) return
    const { g } = this
    const { gap, now } = this.layout
    const breathe = this.calm ? 1 : 1 + Math.sin(this.last * 2.4) * 0.05
    const note = TUNE.findLast((n) => n.at <= view.beat + 0.03) ?? TUNE[0]!
    const x = now - (view.beat - note.at) * this.spread + gap * 0.6
    const size = em * 1.5 * this.hold * breathe
    g.globalAlpha = Math.min(1, this.hold * 1.4)
    g.textAlign = 'center'
    this.sign(SIGN.fermata, x, Math.min(this.y(8, x), this.y(note.place, x) - gap * 3.4) - gap * 1, size, BRONZE)
    g.textAlign = 'left'
    g.globalAlpha = 1
  }

  /** The last path of the tip, as long as a beat. A clear beat draws a clear shape. */
  private drawTrail(now: number, cast: Cast, size: number, side: number): void {
    const { g } = this
    const { W, H } = this.layout
    if (cast.baton) this.trail.push({ x: this.shown.baton.x * W + TIP.x * size * side, y: this.shown.baton.y * H + TIP.y * size, time: now })
    while (this.trail.length && now - this.trail[0]!.time > 0.55) this.trail.shift()
    g.strokeStyle = BRONZE
    g.lineCap = 'butt'
    for (let i = 1; i < this.trail.length; i++) {
      const age = (now - this.trail[i]!.time) / 0.55
      g.globalAlpha = (1 - age) * 0.55
      g.lineWidth = Math.max(1, size * 0.045 * (1 - age))
      g.beginPath()
      g.moveTo(this.trail[i - 1]!.x, this.trail[i - 1]!.y)
      g.lineTo(this.trail[i]!.x, this.trail[i]!.y)
      g.stroke()
    }
    g.globalAlpha = 1
  }
}
