import { FilesetResolver, HandLandmarker, type HandLandmarkerResult } from '@mediapipe/tasks-vision'
import { BARS } from './bars.ts'
import type { Seen } from './assign.ts'

/** Finds hands away from the page's thread, so that the drawing and the sound never wait for it. */
export type Ask = { type: 'start'; base: string } | { type: 'look'; picture: ImageBitmap; time: number }
export type Answer =
  | { type: 'ready'; with: 'GPU' | 'CPU' }
  | { type: 'hands'; time: number; seen: Seen[]; light: number }
  | { type: 'failed'; why: string }

let finder: HandLandmarker | null = null
let engine: 'GPU' | 'CPU' = 'GPU'
let clock = 0
let pictures = 0
let light = 1
/** Twelve dots are enough to know whether somebody has to turn on a lamp. */
const dots = new OffscreenCanvas(4, 3).getContext('2d', { willReadFrequently: true })

/** A graphics card slower than this, in milliseconds per picture, is worse than the processor. */
const SLOW = 60
/** The first pictures are slow everywhere. */
const WARM = 5
const ENOUGH = 15
let looked = 0
let spent = 0

/** Browsers can imitate a graphics card with the processor, ten times slower than using the processor well. Not all of them admit it, so the name is read too. */
function hasGraphics(): boolean {
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2', { failIfMajorPerformanceCaveat: true })
  if (!gl) return false
  const name = String(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER))
  return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)
}
let open: (delegate: 'GPU' | 'CPU') => Promise<HandLandmarker>

self.onmessage = async ({ data }: MessageEvent<Ask>) => {
  try {
    if (data.type === 'start') {
      const files = await FilesetResolver.forVisionTasks(data.base, true)
      open = (delegate) =>
        HandLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetPath: `${data.base}/hand_landmarker.task`, delegate },
          runningMode: 'VIDEO',
          numHands: 2,
          ...BARS,
        })
      engine = hasGraphics() ? 'GPU' : 'CPU'
      finder = await open(engine).catch(() => open((engine = 'CPU')))
      say({ type: 'ready', with: engine })
      return
    }
    if (!finder) return data.picture.close()
    // The detector asks for times that always grow.
    clock = Math.max(clock + 1, Math.round(data.time * 1000))
    const start = performance.now()
    const result = finder.detectForVideo(data.picture, clock)
    if (pictures++ % 15 === 0) light = brightness(data.picture)
    data.picture.close()
    say({ type: 'hands', time: data.time, seen: read(result), light })
    if (engine === 'GPU' && looked < ENOUGH && ++looked > WARM) {
      spent += performance.now() - start
      // As soon as the time for all of them is gone, without waiting for the last one.
      if (spent > SLOW * (ENOUGH - WARM)) {
        const slow = finder
        finder = await open((engine = 'CPU'))
        slow.close()
        say({ type: 'ready', with: engine })
      }
    }
  } catch (error) {
    say({ type: 'failed', why: String(error) })
  }
}

/** The camera is not a mirror and people expect one, so x is turned around, and with it the names of the hands. */
function read(result: HandLandmarkerResult): Seen[] {
  return result.landmarks.map((points, i) => {
    const name = result.handedness[i]?.[0]
    return {
      points: points.map((p) => [1 - p.x, p.y] as const),
      side: name?.categoryName === 'Left' ? 'right' : 'left',
      sure: name?.score ?? 0.5,
    }
  })
}

function brightness(picture: ImageBitmap): number {
  if (!dots) return 1
  dots.drawImage(picture, 0, 0, 4, 3)
  const { data } = dots.getImageData(0, 0, 4, 3)
  let sum = 0
  for (let i = 0; i < data.length; i += 4) sum += 0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!
  return sum / (data.length / 4) / 255
}

const say = (answer: Answer) => self.postMessage(answer)
