/**
 * A person conducting, for tests: one photo of a person's hand from MediaPipe's
 * public test files, moved up and down like a baton. The photo is downloaded,
 * checked and never stored in this repository.
 */
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import type { Browser } from 'playwright-core'

const PHOTO = 'https://storage.googleapis.com/mediapipe-tasks/hand_landmarker/woman_hands.jpg'
/** Of the photo, so that the test always films the same hand. */
const SHA256 = '70cbeb38e198c9862202e0979c21a99b40ca980d3e7b250176c85b1636a40f12'
const FPS = 30
/** Beats of 0.6 s and, at the end, a hand that stays still. The video then starts again. */
export const PERIOD = 0.6

export interface Movie {
  name: string
  /** Seconds of each beat, and how long the hand stays still before and after them. */
  beats: number[]
  before: number
  after: number
  /** How far the hand goes up, as a share of the picture. */
  size: number
  /** Seconds that the shutter stays open: in a dim room, as long as the picture lasts. */
  shutter: number
}
const CALM: Movie = { name: 'conductor', beats: Array(14).fill(PERIOD), before: 0, after: 2.4, size: 95 / 480, shutter: 0 }
/** Somebody who goes from 100 to 167 beats per minute at once, with a large gesture and a dim light. */
export const FAST = { easy: 8, period: 0.36, beats: 24 }
export const HURRIED: Movie = { name: 'hurried', beats: [...Array(FAST.easy).fill(PERIOD), ...Array(FAST.beats).fill(FAST.period)], before: 1, after: 2.4, size: 0.3, shutter: 1 / FPS }

export const seconds = (movie: Movie) => movie.before + movie.beats.reduce((a, b) => a + b, 0) + movie.after

/** Where the hand is: up slowly, down fast, and the lowest point exactly on the beat. */
export function height(movie: Movie, time: number): number {
  let from = movie.before
  if (time < from) return 0
  for (const beat of movie.beats) {
    const part = (time - from) / beat
    if (part < 1) return movie.size * (part < 0.5 ? 1 - (1 - part * 2) ** 2 : 1 - ((part - 0.5) * 2) ** 2)
    from += beat
  }
  return 0
}

/** For each picture, the heights that the hand had while the shutter was open. */
export function exposures(movie: Movie): number[][] {
  const steps = Math.max(1, Math.round(movie.shutter * FPS * 14))
  return Array.from({ length: Math.round(seconds(movie) * FPS) }, (_, i) =>
    Array.from({ length: steps }, (_, k) => height(movie, i / FPS - (k / steps) * movie.shutter)))
}

/** The photo of the hand, checked. */
export async function photo(): Promise<string> {
  const answer = await fetch(PHOTO)
  const data = Buffer.from(await answer.arrayBuffer())
  if (createHash('sha256').update(data).digest('hex') !== SHA256) throw new Error(`${PHOTO} is not the photo this test was written with`)
  return data.toString('base64')
}

/** Runs inside the browser: paints one picture, mixing everything the open shutter saw. */
export const PAINT = `(g, image, heights) => {
  const width = 420, tall = (width * image.height) / image.width
  heights.forEach((up, k) => {
    g.globalAlpha = 1 / (k + 1)
    g.fillStyle = '#4a4f55'
    g.fillRect(0, 0, 640, 480)
    g.drawImage(image, 110, 150 - up * 480, width, tall)
  })
  g.globalAlpha = 1
}`

/** A room at night: a camera that works and shows nothing. */
export async function darkCamera(browser: Browser, folder: URL): Promise<string> {
  await mkdir(folder, { recursive: true })
  const target = new URL('dark.mjpeg', folder)
  const page = await browser.newPage()
  const picture = await page.evaluate(() => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 480 })
    const g = canvas.getContext('2d')!
    g.fillStyle = '#0c0b0e'
    g.fillRect(0, 0, 640, 480)
    return canvas.toDataURL('image/jpeg', 0.92).split(',')[1]!
  })
  await page.close()
  await writeFile(target, Buffer.concat(Array.from({ length: FPS }, () => Buffer.from(picture, 'base64'))))
  return target.pathname.slice(process.platform === 'win32' ? 1 : 0)
}

export async function fakeCamera(browser: Browser, folder: URL, movie = CALM): Promise<string> {
  await mkdir(folder, { recursive: true })
  const target = new URL(`${movie.name}.mjpeg`, folder)
  const saved = await readFile(target).catch(() => null)
  if (saved) return target.pathname.slice(process.platform === 'win32' ? 1 : 0)
  const page = await browser.newPage()
  const pictures = await page.evaluate(
    async ({ photo, exposures, paint }) => {
      const image = new Image()
      image.src = `data:image/jpeg;base64,${photo}`
      await image.decode()
      const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 480 })
      const g = canvas.getContext('2d')!
      // oxlint-disable-next-line no-eval -- a function of this file, sent to the test page as text
      const draw = eval(paint)
      return exposures.map((heights) => {
        draw(g, image, heights)
        return canvas.toDataURL('image/jpeg', 0.92).split(',')[1]!
      })
    },
    { photo: await photo(), exposures: exposures(movie), paint: PAINT },
  )
  await page.close()
  await writeFile(target, Buffer.concat(pictures.map((p) => Buffer.from(p, 'base64'))))
  return target.pathname.slice(process.platform === 'win32' ? 1 : 0)
}
