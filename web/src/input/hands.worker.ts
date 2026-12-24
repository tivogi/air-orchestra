import { FilesetResolver, HandLandmarker, type HandLandmarkerResult } from '@mediapipe/tasks-vision'
import type { Seen } from './assign.ts'

/** Finds hands away from the page's thread, so that the drawing and the sound never wait for it. */
export type Ask = { type: 'start'; base: string } | { type: 'look'; picture: ImageBitmap; time: number }
export type Answer =
  | { type: 'ready'; with: 'GPU' | 'CPU' }
  | { type: 'hands'; time: number; seen: Seen[] }
  | { type: 'failed'; why: string }

let finder: HandLandmarker | null = null
let engine: 'GPU' | 'CPU' = 'GPU'
let clock = 0

/** A graphics card slower than this, in milliseconds per picture, is worse than the processor. */
const SLOW = 60
/** The first pictures are slow everywhere. */
const WARM = 5
const ENOUGH = 15
let looked = 0
let spent = 0

/** Browsers can imitate a graphics card with the processor, ten times slower than using the processor well. */
function hasGraphics(): boolean {
  return new OffscreenCanvas(1, 1).getContext('webgl2', { failIfMajorPerformanceCaveat: true }) !== null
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
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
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
    data.picture.close()
    say({ type: 'hands', time: data.time, seen: read(result) })
    if (engine === 'GPU' && looked < ENOUGH && ++looked > WARM) {
      spent += performance.now() - start
      if (looked === ENOUGH && spent / (ENOUGH - WARM) > SLOW) {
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

const say = (answer: Answer) => self.postMessage(answer)
