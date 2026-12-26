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
const BEATS = 14
const STILL = 2.4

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

export async function fakeCamera(browser: Browser, folder: URL): Promise<string> {
  await mkdir(folder, { recursive: true })
  const target = new URL('conductor.mjpeg', folder)
  const saved = await readFile(target).catch(() => null)
  if (saved) return target.pathname.slice(process.platform === 'win32' ? 1 : 0)
  const answer = await fetch(PHOTO)
  const photo = Buffer.from(await answer.arrayBuffer())
  if (createHash('sha256').update(photo).digest('hex') !== SHA256) throw new Error(`${PHOTO} is not the photo this test was written with`)
  const page = await browser.newPage()
  const frames = Math.round((BEATS * PERIOD + STILL) * FPS)
  const pictures = await page.evaluate(
    async ({ photo, frames, fps, period, beats }) => {
      const image = new Image()
      image.src = `data:image/jpeg;base64,${photo}`
      await image.decode()
      const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 480 })
      const g = canvas.getContext('2d')!
      const out: string[] = []
      for (let i = 0; i < frames; i++) {
        const beat = Math.min(beats, i / fps / period)
        const part = beat % 1
        // Up slowly, down fast, and the lowest point exactly on the beat.
        const up = part < 0.5 ? 1 - (1 - part * 2) ** 2 : 1 - ((part - 0.5) * 2) ** 2
        g.fillStyle = '#4a4f55'
        g.fillRect(0, 0, 640, 480)
        const width = 420
        const height = (width * image.height) / image.width
        g.drawImage(image, 110, 150 - up * 95, width, height)
        out.push(canvas.toDataURL('image/jpeg', 0.92).split(',')[1]!)
      }
      return out
    },
    { photo: photo.toString('base64'), frames, fps: FPS, period: PERIOD, beats: BEATS },
  )
  await page.close()
  await writeFile(target, Buffer.concat(pictures.map((p) => Buffer.from(p, 'base64'))))
  return target.pathname.slice(process.platform === 'win32' ? 1 : 0)
}
