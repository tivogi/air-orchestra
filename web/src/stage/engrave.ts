import { SIGN, type Sign } from './notation.ts'

/** Where the notes go and how they look. The hall and the poster are engraved by the same hand. */
export interface Sheet {
  /** Pixels between two lines of the staff. */
  gap: number
  /** Where a note goes, from left to right. Null leaves it out. */
  x: (note: Sign) => number | null
  /** The height of a place of the staff at a point. The lines bend, so it depends on x. */
  y: (place: number, x: number) => number
  look: (note: Sign, x: number) => { colour: string; alpha?: number; size?: number }
  /** Where the staff starts and ends: a tie to a note of another line goes that far. */
  from: number
  to: number
  /** Thinnest line this surface can show. */
  thin: number
}

export const FONT = 'Signs'

/** Heads, ledger lines, stems, flags, beams, dots and ties. Every stem goes up, because the tune never passes the middle line. */
export function engrave(g: CanvasRenderingContext2D, notes: readonly Sign[], sheet: Sheet): void {
  const { gap, y } = sheet
  const em = gap * 4
  const sign = (text: string, x: number, at: number, size: number, colour: string) => {
    g.font = `${size}px ${FONT}`
    g.fillStyle = colour
    g.fillText(text, x, at)
  }
  notes.forEach((note, i) => {
    const x = sheet.x(note)
    if (x === null) return
    const { colour, alpha = 1, size = 1 } = sheet.look(note, x)
    if (alpha <= 0.01) return
    g.globalAlpha = alpha
    const head = gap * (note.length >= 2 ? 1.18 : 1.16) * size
    const drop = y(note.place, x)
    g.strokeStyle = colour
    g.lineCap = 'butt'
    g.lineWidth = Math.max(sheet.thin, gap * 0.1)
    for (let ledger = -2; ledger >= note.place; ledger -= 2) {
      g.beginPath()
      g.moveTo(x - gap * 0.42, y(ledger, x))
      g.lineTo(x + head + gap * 0.42, y(ledger, x))
      g.stroke()
    }
    sign(note.length >= 2 ? SIGN.half : SIGN.black, x, drop, em * size, colour)
    const stem = x + head - g.lineWidth / 2
    const top = drop - gap * 3.4
    g.beginPath()
    g.moveTo(stem, drop - gap * 0.16)
    g.lineTo(stem, top)
    g.stroke()
    const next = notes[i + 1]
    const x2 = next && sheet.x(next)
    if (note.length === 0.5 && !note.beam && !note.beamed) sign(SIGN.flag, stem - g.lineWidth / 2, top, em, colour)
    if (note.beam && next && x2 != null) {
      const top2 = y(next.place, x2) - gap * 3.4
      g.fillStyle = colour
      g.beginPath()
      g.moveTo(stem - g.lineWidth / 2, top)
      g.lineTo(x2 + gap * 1.16, top2)
      g.lineTo(x2 + gap * 1.16, top2 + gap * 0.5)
      g.lineTo(stem - g.lineWidth / 2, top + gap * 0.5)
      g.fill()
    }
    // The dot goes in a space, never on a line.
    if (note.length === 1.5) sign(SIGN.dot, x + gap * 1.65, y(note.place + (note.place % 2 ? 0 : 1), x), em, colour)
    const tie = (a: number, b: number) => {
      const under = drop + gap * 0.75
      g.lineWidth = Math.max(sheet.thin, gap * 0.11)
      g.beginPath()
      g.moveTo(a, under)
      g.quadraticCurveTo((a + b) / 2, under + Math.min(gap * 0.95, (b - a) * 0.3), b, under)
      g.stroke()
    }
    if (note.tied) tie(x + gap * 0.9, x2 == null ? sheet.to : x2 + gap * 0.3)
    if (note.joined && (i === 0 || sheet.x(notes[i - 1]!) === null)) tie(sheet.from, x + gap * 0.3)
  })
  g.globalAlpha = 1
}
