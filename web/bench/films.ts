/**
 * Films a photo of a hand at four speeds, two sizes and two lights, shows the
 * films to the real detector and keeps what it answered: places and names, no
 * pictures. tests/fast-hand.test.ts plays the music from them.
 *
 *   npm run films        about a minute, without the graphics card
 */
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { PAINT, exposures, photo, type Movie } from '../e2e/fake-camera.ts'
import { palm, readHand, type Spot } from '../src/gestures/hand-shape.ts'
import { BARS } from '../src/input/bars.ts'

const PORT = 5391
const FPS = 30
const films = [0.6, 0.42, 0.33, 0.27].flatMap((period) => [0.18, 0.32].flatMap((size) => [1 / 100, 1 / 30].map((shutter): Movie & { period: number } =>
  ({ name: '', period, beats: Array(Math.round(4 / period)).fill(period), before: 1.2, after: 0, size, shutter }))))

type Found = { points: Spot[]; name: string; sure: number }[]
const server = await createServer({ server: { port: PORT, strictPort: true }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--disable-gpu'] })
const hand = await photo()
const kept: object[] = []

async function show(k: number): Promise<void> {
  const page = await browser.newPage()
  await page.route('**/blank.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }))
  await page.goto(`http://localhost:${PORT}/blank.html`)
  for (let n = k; n < films.length; n += 3) {
    const film = films[n]!
    const answers: Found[] = await page.evaluate(async ({ hand, pictures, paint, bars, fps }) => {
      const { FilesetResolver, HandLandmarker } = await import('/node_modules/@mediapipe/tasks-vision/vision_bundle.mjs' as string)
      const files = await FilesetResolver.forVisionTasks('/node_modules/@mediapipe/tasks-vision/wasm')
      const finder = await HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: '/vision/hand_landmarker.task', delegate: 'CPU' }, runningMode: 'VIDEO', numHands: 2, ...bars })
      const image = new Image()
      image.src = `data:image/jpeg;base64,${hand}`
      await image.decode()
      const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 480 })
      const g = canvas.getContext('2d')!
      // oxlint-disable-next-line no-eval -- a function of the tests, sent to a blank page as text
      const draw = eval(paint)
      const out = pictures.map((heights, i) => {
        draw(g, image, heights)
        const r = finder.detectForVideo(canvas, 1 + Math.round((i * 1000) / fps))
        return r.landmarks.map((points: { x: number; y: number }[], j: number) =>
          ({ points: points.map((p) => [1 - p.x, p.y]), name: r.handedness[j][0].categoryName, sure: r.handedness[j][0].score }))
      })
      finder.close()
      return out
    }, { hand, pictures: exposures(film), paint: PAINT, bars: BARS, fps: FPS })
    const { period, size, shutter } = film
    const short = (v: number) => Number(v.toFixed(3))
    // The photo shows one hand. Its first name is the right one.
    const real = answers[0]![0]!.name
    kept[n] = { period, size, shutter: short(shutter), before: film.before, pictures: answers.map((found) => found.map(({ points, name, sure }) => {
      const [x, y] = palm(points)
      return [short(x), short(y), name === real ? 1 : 0, short(sure), short(readHand(points).fist)]
    })) }
  }
}
await Promise.all([0, 1, 2].map(show))
await writeFile(new URL('../tests/fast-hand.fixture.json', import.meta.url), `[\n${kept.map((k) => JSON.stringify(k)).join(',\n')}\n]\n`)
await browser.close()
await server.close()
process.exit(0)
