import { BRONZE, COPPER, DARK_WOOD, FELT, HALL, REED, SILVER, WOOD } from './colours.ts'

/**
 * The instruments, drawn from their real proportions. One unit is the height
 * of the drawing, the origin is the middle of its foot, and y grows upwards.
 * Asleep they are an outline; awake they get their colour and keep the outline,
 * because dark wood on a dark stage would disappear.
 */
type G = CanvasRenderingContext2D
type Pen = (g: G, ink: Ink) => void

class Ink {
  readonly awake: boolean
  private readonly g: G
  private readonly thin: number
  constructor(g: G, awake: boolean, thin: number) {
    this.g = g
    this.awake = awake
    this.thin = thin
  }

  /** A solid piece. */
  body(path: Path2D, colour: string): void {
    if (this.awake) {
      this.g.strokeStyle = FELT
      this.g.lineWidth = this.thin * 1.5
      this.g.lineJoin = 'round'
      this.g.stroke(path)
      this.g.fillStyle = colour
      this.g.fill(path)
      return
    }
    this.g.fillStyle = HALL
    this.g.fill(path)
    this.g.strokeStyle = FELT
    this.g.lineWidth = this.thin
    this.g.lineJoin = 'round'
    this.g.stroke(path)
  }

  /** A tube: its colour awake, its two edges asleep. */
  tube(path: Path2D, width: number, colour: string): void {
    const g = this.g
    g.lineCap = 'round'
    g.lineJoin = 'round'
    if (this.awake) {
      g.strokeStyle = FELT
      g.lineWidth = width + this.thin * 1.5
      g.stroke(path)
      g.strokeStyle = colour
      g.lineWidth = width
      g.stroke(path)
      return
    }
    g.strokeStyle = FELT
    g.lineWidth = width
    g.stroke(path)
    g.strokeStyle = HALL
    g.lineWidth = Math.max(0.001, width - this.thin * 2)
    g.stroke(path)
  }

  /** Dark detail over a solid piece. Asleep it is a line like the rest. */
  mark(path: Path2D, width = 0): void {
    const g = this.g
    if (width) {
      g.lineCap = 'round'
      g.strokeStyle = this.awake ? HALL : FELT
      g.lineWidth = this.awake ? width : Math.min(width, this.thin)
      g.stroke(path)
    } else {
      g.fillStyle = this.awake ? HALL : FELT
      g.fill(path)
    }
  }
}

const path = (draw: (p: Path2D) => void) => {
  const p = new Path2D()
  draw(p)
  return p
}
const dot = (x: number, y: number, r: number) => path((p) => p.arc(x, y, r, 0, 7))
const bar = (x: number, y: number, w: number, h: number, r = 0) => path((p) => p.roundRect(x - w / 2, y, w, h, r))
const stroke = (...points: [number, number][]) => path((p) => points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))))

/** Violin, viola, cello and bass share a plan. Numbers are shares of the length of the body. */
function bowed(kind: { body: number; neck: number; slope: number; pin: number; colour: string }): Pen {
  return (g, ink) => {
    g.save()
    g.translate(0, kind.pin)
    g.scale(kind.body, kind.body)
    const s = kind.slope
    if (kind.pin) ink.mark(stroke([0, 0], [0, -kind.pin / kind.body]), 0.02)
    const side = (p: Path2D, m: 1 | -1, up: boolean) => {
      const x = (v: number) => v * m
      if (up) {
        p.bezierCurveTo(x(0.13), 0, x(0.292), 0.06, x(0.292), 0.23)
        p.bezierCurveTo(x(0.292), 0.3, x(0.264), 0.335, x(0.25), 0.36)
        p.lineTo(x(0.27), 0.385)
        p.bezierCurveTo(x(0.2), 0.395, x(0.155), 0.46, x(0.155), 0.525)
        p.bezierCurveTo(x(0.155), 0.6, x(0.18), 0.64, x(0.226), 0.653)
        p.lineTo(x(0.212), 0.68)
        p.bezierCurveTo(x(0.23), 0.71, x(0.236), 0.75, x(0.236), 0.8 - s * 0.04)
        p.bezierCurveTo(x(0.236), 0.92 - s * 0.05, x(0.13 - s * 0.05), 0.985 - s * 0.06, x(0.04), 1)
      } else {
        p.bezierCurveTo(x(0.13 - s * 0.05), 0.985 - s * 0.06, x(0.236), 0.92 - s * 0.05, x(0.236), 0.8 - s * 0.04)
        p.bezierCurveTo(x(0.236), 0.75, x(0.23), 0.71, x(0.212), 0.68)
        p.lineTo(x(0.226), 0.653)
        p.bezierCurveTo(x(0.18), 0.64, x(0.155), 0.6, x(0.155), 0.525)
        p.bezierCurveTo(x(0.155), 0.46, x(0.2), 0.395, x(0.27), 0.385)
        p.lineTo(x(0.25), 0.36)
        p.bezierCurveTo(x(0.264), 0.335, x(0.292), 0.3, x(0.292), 0.23)
        p.bezierCurveTo(x(0.292), 0.06, x(0.13), 0, 0, 0)
      }
    }
    // The neck goes first, so that the body covers its foot.
    const top = kind.neck
    ink.body(path((p) => {
      p.moveTo(-0.03, 0.96)
      p.lineTo(-0.024, top)
      p.lineTo(-0.034, top + 0.02)
      p.lineTo(-0.026, top + 0.13)
      p.arc(0, top + 0.155, 0.045, Math.PI * 1.2, -Math.PI * 0.2, true)
      p.lineTo(0.026, top + 0.13)
      p.lineTo(0.034, top + 0.02)
      p.lineTo(0.024, top)
      p.lineTo(0.03, 0.96)
    }), kind.colour)
    for (const [i, y] of [0.035, 0.06, 0.085, 0.11].entries()) ink.mark(stroke([i % 2 ? 0.02 : -0.02, top + y], [i % 2 ? 0.085 : -0.085, top + y + 0.008]), 0.018)
    ink.mark(dot(0, top + 0.155, 0.016))
    ink.body(path((p) => {
      p.moveTo(0, 0)
      side(p, 1, true)
      p.lineTo(-0.04, 1)
      side(p, -1, false)
      p.closePath()
    }), kind.colour)
    // f holes
    for (const m of [-1, 1]) {
      ink.mark(path((p) => {
        p.moveTo(m * 0.083, 0.6)
        p.bezierCurveTo(m * 0.06, 0.55, m * 0.14, 0.5, m * 0.125, 0.41)
      }), 0.017)
      ink.mark(dot(m * 0.092, 0.6, 0.015))
      ink.mark(dot(m * 0.117, 0.408, 0.018))
    }
    ink.mark(path((p) => { p.moveTo(-0.03, 0.63); p.lineTo(-0.024, top); p.lineTo(0.024, top); p.lineTo(0.03, 0.63); p.closePath() }))
    ink.mark(path((p) => { p.moveTo(-0.018, 0.05); p.lineTo(-0.036, 0.29); p.lineTo(0.036, 0.29); p.lineTo(0.018, 0.05); p.closePath() }))
    ink.mark(stroke([-0.062, 0.482], [-0.045, 0.505], [0.045, 0.505], [0.062, 0.482]), 0.014)
    if (ink.awake) {
      g.strokeStyle = FELT
      g.lineWidth = 0.0055
      for (const x of [-0.021, -0.007, 0.007, 0.021]) g.stroke(stroke([x * 1.25, 0.29], [x * 1.35, 0.5], [x * 0.75, top]))
    }
    g.restore()
  }
}

const bow: Pen = (_, ink) => {
  ink.mark(stroke([0.028, 0.03], [0.028, 0.95]), 0.006)
  ink.tube(path((p) => { p.moveTo(0, 0); p.quadraticCurveTo(0.012, 0.5, 0, 0.94); p.quadraticCurveTo(0.002, 0.985, 0.03, 0.965) }), 0.017, DARK_WOOD)
  ink.body(path((p) => p.roundRect(0.002, 0.05, 0.034, 0.075, 0.008)), FELT)
}

const flute: Pen = (_, ink) => {
  ink.body(bar(0, 0, 0.044, 1, 0.02), SILVER)
  for (const y of [0.19, 0.725]) ink.mark(stroke([-0.024, y], [0.024, y]), 0.012)
  ink.body(path((p) => p.ellipse(0, 0.865, 0.036, 0.05, 0, 0, 7)), SILVER)
  ink.mark(path((p) => p.ellipse(0, 0.865, 0.011, 0.017, 0, 0, 7)))
  ink.mark(stroke([0.031, 0.05], [0.031, 0.66]), 0.008)
  for (const y of [0.06, 0.115, 0.255, 0.31, 0.365, 0.45, 0.505, 0.56, 0.615]) {
    ink.body(dot(0.004, y, 0.026), SILVER)
    ink.mark(dot(0.004, y, 0.009))
  }
}

const oboe: Pen = (_, ink) => {
  ink.mark(stroke([0, 0.9], [0, 1]), 0.013)
  ink.body(path((p) => { p.moveTo(-0.017, 0.9); p.lineTo(0.017, 0.9); p.lineTo(0.03, 0.17); p.quadraticCurveTo(0.033, 0.06, 0.066, 0); p.lineTo(-0.066, 0); p.quadraticCurveTo(-0.033, 0.06, -0.03, 0.17); p.closePath() }), REED)
  for (const [y, w] of [[0.02, 0.05], [0.17, 0.032], [0.52, 0.025]] as const) ink.mark(stroke([-w, y], [w, y]), 0.013)
  ink.mark(stroke([0.036, 0.22], [0.031, 0.49]), 0.008)
  ink.mark(stroke([-0.03, 0.56], [-0.026, 0.8]), 0.008)
  for (const y of [0.245, 0.31, 0.375, 0.44, 0.585, 0.65, 0.715]) ink.mark(dot(0, y, 0.0135))
  ink.mark(stroke([-0.03, 0.27], [-0.062, 0.235]), 0.013)
  ink.mark(stroke([-0.026, 0.79], [-0.05, 0.815]), 0.013)
}

const bassoon: Pen = (_, ink) => {
  ink.tube(path((p) => { p.moveTo(-0.042, 0.79); p.bezierCurveTo(-0.045, 0.92, -0.075, 0.95, -0.115, 0.91); p.quadraticCurveTo(-0.15, 0.87, -0.185, 0.885) }), 0.012, SILVER)
  ink.mark(stroke([-0.185, 0.885], [-0.225, 0.895]), 0.015)
  ink.body(bar(0.034, 0.3, 0.058, 0.62, 0.006), REED)
  ink.body(path((p) => { p.moveTo(0.008, 0.9); p.lineTo(0.002, 1); p.lineTo(0.066, 1); p.lineTo(0.06, 0.9); p.closePath() }), REED)
  ink.body(bar(0.034, 0.965, 0.07, 0.035, 0.008), FELT)
  ink.body(bar(-0.036, 0.3, 0.052, 0.5, 0.006), REED)
  ink.body(path((p) => p.roundRect(-0.072, 0, 0.144, 0.36, [0.012, 0.012, 0.03, 0.03])), REED)
  for (const [x, w, y] of [[0, 0.07, 0.35], [0, 0.07, 0.03], [0.034, 0.03, 0.62], [-0.036, 0.026, 0.57]] as const) ink.mark(stroke([x - w, y], [x + w, y]), 0.013)
  for (const [x, y, r] of [[-0.036, 0.42, 0.012], [-0.036, 0.48, 0.012], [-0.036, 0.64, 0.012], [-0.036, 0.7, 0.012], [0.034, 0.44, 0.017], [0.034, 0.52, 0.017], [0.034, 0.74, 0.02], [-0.03, 0.12, 0.018], [-0.03, 0.2, 0.018], [0.03, 0.16, 0.022], [0.03, 0.26, 0.015]] as const) ink.mark(dot(x, y, r))
  ink.mark(stroke([0.071, 0.4], [0.071, 0.86]), 0.007)
}

const horn: Pen = (g, ink) => {
  // Mouthpipe, two turns of tube, three valves and the bell that points back and down.
  ink.tube(path((p) => { p.moveTo(-0.37, 0.87); p.bezierCurveTo(-0.2, 0.9, 0.05, 0.95, 0.2, 0.82) }), 0.026, BRONZE)
  ink.body(path((p) => { p.moveTo(-0.365, 0.888); p.lineTo(-0.44, 0.905); p.lineTo(-0.45, 0.85); p.lineTo(-0.367, 0.852); p.closePath() }), BRONZE)
  ink.tube(path((p) => p.arc(0, 0.56, 0.3, 0, 7)), 0.05, BRONZE)
  ink.tube(path((p) => p.arc(0.01, 0.57, 0.215, 0.4, 5.6)), 0.032, BRONZE)
  ink.tube(path((p) => { p.moveTo(-0.06, 0.38); p.bezierCurveTo(-0.13, 0.46, -0.13, 0.62, -0.05, 0.7) }), 0.024, BRONZE)
  g.save()
  g.translate(0.02, 0.56)
  g.rotate(0.5)
  for (const x of [-0.095, 0, 0.095]) {
    ink.tube(path((p) => p.roundRect(x - 0.024, -0.15, 0.048, 0.11, 0.024)), 0.016, BRONZE)
    ink.body(dot(x, 0.02, 0.046), BRONZE)
    ink.mark(dot(x, 0.02, 0.013))
    ink.mark(stroke([x, 0.066], [x + 0.012, 0.15]), 0.011)
  }
  g.restore()
  ink.body(path((p) => {
    p.moveTo(-0.27, 0.43)
    p.bezierCurveTo(-0.2, 0.25, -0.02, 0.22, 0.05, 0.36)
    p.lineTo(0.41, 0.17)
    p.bezierCurveTo(0.33, -0.05, 0.12, -0.05, 0.0, 0.0)
    p.bezierCurveTo(-0.16, 0.08, -0.29, 0.22, -0.32, 0.4)
    p.closePath()
  }), BRONZE)
  g.save()
  g.translate(0.2, 0.17)
  g.rotate(-0.42)
  ink.body(path((p) => p.ellipse(0, 0, 0.235, 0.185, 0, 0, 7)), BRONZE)
  ink.mark(path((p) => p.ellipse(0, 0.005, 0.185, 0.138, 0, 0, 7)), ink.awake ? 0 : 0.01)
  g.restore()
}

const trumpet: Pen = (g, ink) => {
  // Drawn lying down and one unit long, then lifted as when it is played.
  g.save()
  g.translate(-0.05, 0.42)
  g.rotate(0.62)
  ink.tube(path((p) => { p.moveTo(-0.5, 0.075); p.lineTo(0.28, 0.075); p.arc(0.28, 0, 0.075, Math.PI / 2, -Math.PI / 2, true); p.lineTo(-0.14, -0.075); p.arc(-0.14, -0.0, 0.075, -Math.PI / 2, Math.PI * 0.62, true) }), 0.03, BRONZE)
  ink.body(path((p) => {
    p.moveTo(-0.16, 0.013)
    p.lineTo(0.22, 0.016)
    p.bezierCurveTo(0.4, 0.024, 0.46, 0.06, 0.5, 0.15)
    p.lineTo(0.512, 0.15)
    p.lineTo(0.512, -0.15)
    p.lineTo(0.5, -0.15)
    p.bezierCurveTo(0.46, -0.06, 0.4, -0.024, 0.22, -0.016)
    p.lineTo(-0.16, -0.013)
    p.closePath()
  }), BRONZE)
  ink.body(path((p) => { p.moveTo(-0.5, 0.092); p.lineTo(-0.565, 0.108); p.lineTo(-0.565, 0.042); p.lineTo(-0.5, 0.058); p.closePath() }), BRONZE)
  for (const x of [-0.065, 0.015, 0.095]) {
    ink.mark(stroke([x, 0.13], [x, 0.19]), 0.013)
    ink.body(path((p) => p.roundRect(x - 0.031, -0.135, 0.062, 0.27, 0.012)), BRONZE)
    ink.mark(stroke([x - 0.031, 0.09], [x + 0.031, 0.09]), 0.01)
    ink.mark(stroke([x - 0.031, -0.095], [x + 0.031, -0.095]), 0.01)
    ink.body(path((p) => p.roundRect(x - 0.026, 0.185, 0.052, 0.018, 0.008)), FELT)
  }
  g.restore()
}

const timpano: Pen = (g, ink) => {
  ink.mark(stroke([-0.3, 0.02], [0, 0.17], [0.3, 0.02]), 0.03)
  ink.mark(stroke([0, 0.02], [0, 0.3]), 0.03)
  for (const x of [-0.3, 0, 0.3]) ink.mark(dot(x, 0.02, 0.026))
  ink.body(path((p) => { p.moveTo(-0.44, 0.78); p.bezierCurveTo(-0.43, 0.35, -0.2, 0.2, 0, 0.2); p.bezierCurveTo(0.2, 0.2, 0.43, 0.35, 0.44, 0.78); p.closePath() }), COPPER)
  for (const x of [-0.36, -0.13, 0.13, 0.36]) ink.mark(path((p) => { p.moveTo(x * 1.12, 0.74); p.quadraticCurveTo(x * 1.05, 0.42, x * 0.5, 0.25) }), 0.012)
  ink.body(path((p) => p.ellipse(0, 0.8, 0.46, 0.115, 0, 0, 7)), COPPER)
  ink.body(path((p) => p.ellipse(0, 0.812, 0.42, 0.092, 0, 0, 7)), FELT)
  for (const x of [-0.42, -0.24, 0, 0.24, 0.42]) {
    const y = 0.8 - Math.sqrt(1 - (x / 0.47) ** 2) * 0.115
    ink.mark(stroke([x, y + 0.03], [x, y - 0.06]), 0.015)
    ink.mark(stroke([x - 0.028, y + 0.035], [x + 0.028, y + 0.035]), 0.016)
  }
  g.strokeStyle = HALL
}

const mallet: Pen = (_, ink) => {
  ink.mark(stroke([0, 0], [0, 0.8]), 0.022)
  ink.body(dot(0, 0.86, 0.075), FELT)
}

const violin = bowed({ body: 0.61, neck: 1.42, slope: 0, pin: 0, colour: WOOD })
const cello = bowed({ body: 0.6, neck: 1.27, slope: 0.1, pin: 0.085, colour: DARK_WOOD })
const bass = bowed({ body: 0.62, neck: 1.31, slope: 1.5, pin: 0.04, colour: DARK_WOOD })

interface Place { draw: Pen; x: number; y?: number; size: number; turn?: number }

/** Who sits in each section. Sizes are shares of the height given to the section. */
const GROUPS: Record<string, Place[]> = {
  violins: [
    { draw: violin, x: -0.43, y: 0.12, size: 0.7, turn: 0.15 },
    { draw: violin, x: -0.1, y: 0, size: 0.76, turn: 0.02 },
    { draw: violin, x: 0.23, y: 0.1, size: 0.7, turn: -0.13 },
    { draw: bow, x: 0.43, y: 0.02, size: 0.8, turn: -0.12 },
  ],
  winds: [
    { draw: flute, x: -0.3, y: 0.06, size: 0.88, turn: 0.13 },
    { draw: oboe, x: -0.07, y: 0.02, size: 0.86, turn: 0.03 },
    { draw: bassoon, x: 0.21, y: 0, size: 1.12, turn: -0.05 },
  ],
  drums: [
    { draw: timpano, x: -0.33, y: 0.16, size: 0.6 },
    { draw: timpano, x: 0.24, y: 0, size: 0.74 },
    { draw: mallet, x: 0.6, y: 0.5, size: 0.5, turn: 0.75 },
  ],
  brass: [
    { draw: horn, x: -0.22, y: 0.02, size: 0.8, turn: 0 },
    { draw: trumpet, x: 0.34, y: 0.22, size: 0.72, turn: 0 },
  ],
  low: [
    { draw: cello, x: -0.3, y: 0, size: 1.06, turn: 0.07 },
    { draw: bass, x: 0.27, y: 0.02, size: 1.26, turn: -0.04 },
  ],
}

/** Paints a section once. Moving a picture is much cheaper than drawing two hundred curves sixty times a second. */
export function portrait(section: string, height: number, awake: boolean, sharp: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(height * 1.7 * sharp)
  canvas.height = Math.ceil(height * 1.5 * sharp)
  const g = canvas.getContext('2d')!
  g.scale(sharp, sharp)
  g.translate(height * 0.85, height * 1.42)
  g.scale(height, -height)
  for (const place of GROUPS[section]!) {
    g.save()
    g.translate(place.x, place.y ?? 0)
    g.rotate(place.turn ?? 0)
    g.scale(place.size, place.size)
    place.draw(g, new Ink(g, awake, 2 / height / place.size))
    g.restore()
  }
  return canvas
}

/** Where the foot of the drawing is inside the picture `portrait` returns, as shares of `height`. */
export const FOOT = { x: 0.85, y: 1.42, width: 1.7, height: 1.5 }
