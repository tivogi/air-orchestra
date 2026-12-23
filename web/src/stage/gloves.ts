import { BRONZE, FELT, HALL } from './colours.ts'

type G = CanvasRenderingContext2D
type P = readonly [number, number]

/**
 * White gloves, as in silent film. `size` is the height of a hand. The tip of
 * the baton is at (-1.2, -0.68) hands from the point where the glove is drawn.
 */
export const TIP = { x: -1.2, y: -0.68 }

export function glove(g: G, x: number, y: number, size: number, kind: 'baton' | 'open' | 'fist', mirrored: boolean, turn = 0): void {
  g.save()
  g.translate(x, y)
  g.scale(mirrored ? -size : size, size)
  g.rotate(turn)
  g.lineCap = g.lineJoin = 'round'
  if (kind === 'baton') baton(g)
  else if (kind === 'fist') fist(g)
  else open(g)
  g.restore()
}

function finger(g: G, a: P, middle: P, b: P, width: number): void {
  for (const [colour, extra] of [[HALL, 0.055], [FELT, 0]] as const) {
    g.strokeStyle = colour
    g.lineWidth = width + extra
    g.beginPath()
    g.moveTo(...a)
    g.quadraticCurveTo(...middle, ...b)
    g.stroke()
  }
}

function palm(g: G, x: number, y: number, a: number, b: number, turn: number): void {
  for (const [colour, extra] of [[HALL, 0.028], [FELT, 0]] as const) {
    g.fillStyle = colour
    g.beginPath()
    g.ellipse(x, y, a + extra, b + extra, turn, 0, 7)
    g.fill()
  }
}

function cuff(g: G, x: number, y: number, turn: number): void {
  g.save()
  g.translate(x, y)
  g.rotate(turn)
  g.fillStyle = HALL
  g.fillRect(-0.27, -0.035, 0.54, 0.23)
  g.fillStyle = FELT
  g.beginPath()
  g.roundRect(-0.245, 0, 0.49, 0.17, 0.045)
  g.fill()
  g.fillStyle = BRONZE
  g.beginPath()
  g.arc(0.13, 0.085, 0.034, 0, 7)
  g.fill()
  g.restore()
}

function seams(g: G, points: readonly P[], length: number): void {
  g.strokeStyle = HALL
  g.lineWidth = 0.028
  for (const [x, y] of points) {
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + 0.02, y + length)
    g.stroke()
  }
}

function baton(g: G): void {
  finger(g, [0.44, 0.34], [0.56, 0.5], [0.64, 0.62], 0.32)
  cuff(g, 0.71, 0.68, -0.5)
  palm(g, 0.43, 0.27, 0.25, 0.29, -0.35)
  // A baton is thick at the cork and ends in a point.
  g.fillStyle = BRONZE
  g.beginPath()
  g.moveTo(0.14, 0.05)
  g.lineTo(TIP.x, TIP.y)
  g.lineTo(0.09, 0.105)
  g.closePath()
  g.fill()
  g.beginPath()
  g.ellipse(0.1, 0.06, 0.17, 0.075, 0.52, 0, 7)
  g.fill()
  finger(g, [0.44, 0.5], [0.32, 0.54], [0.24, 0.47], 0.15)
  finger(g, [0.42, 0.39], [0.24, 0.43], [0.15, 0.35], 0.165)
  finger(g, [0.42, 0.26], [0.2, 0.3], [0.09, 0.21], 0.175)
  finger(g, [0.42, 0.13], [0.2, 0.14], [0.05, 0.07], 0.17)
  finger(g, [0.52, 0.12], [0.38, -0.06], [0.13, -0.045], 0.17)
}

function open(g: G): void {
  g.translate(-0.3, 0)
  finger(g, [0.3, 0.42], [0.33, 0.56], [0.35, 0.66], 0.36)
  cuff(g, 0.37, 0.72, -0.12)
  finger(g, [0.52, 0.26], [0.62, 0.02], [0.7, -0.2], 0.165)
  finger(g, [0.42, 0.2], [0.47, -0.14], [0.48, -0.44], 0.185)
  finger(g, [0.27, 0.18], [0.25, -0.18], [0.21, -0.52], 0.19)
  finger(g, [0.13, 0.24], [0.03, -0.08], [-0.07, -0.36], 0.18)
  finger(g, [0.2, 0.46], [-0.08, 0.36], [-0.25, 0.1], 0.185)
  g.fillStyle = FELT
  g.beginPath()
  g.ellipse(0.32, 0.34, 0.275, 0.25, 0.1, 0, 7)
  g.fill()
  seams(g, [[0.18, 0.24], [0.31, 0.2], [0.44, 0.23]], 0.15)
}

function fist(g: G): void {
  g.translate(-0.3, 0)
  finger(g, [0.3, 0.42], [0.33, 0.56], [0.35, 0.66], 0.36)
  cuff(g, 0.37, 0.72, -0.12)
  palm(g, 0.31, 0.3, 0.29, 0.27, 0.05)
  finger(g, [0.52, 0.2], [0.55, 0.28], [0.52, 0.37], 0.15)
  finger(g, [0.39, 0.12], [0.42, 0.24], [0.4, 0.36], 0.165)
  finger(g, [0.24, 0.1], [0.27, 0.22], [0.26, 0.35], 0.165)
  finger(g, [0.09, 0.15], [0.1, 0.25], [0.12, 0.34], 0.155)
  finger(g, [0.02, 0.36], [0.16, 0.48], [0.37, 0.42], 0.165)
}
