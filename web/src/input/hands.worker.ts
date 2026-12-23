import { FilesetResolver, HandLandmarker, type HandLandmarkerResult } from '@mediapipe/tasks-vision'
import type { Seen } from './assign.ts'

/** Finds hands away from the page's thread, so that the drawing and the sound never wait for it. */
export type Ask = { type: 'start'; base: string } | { type: 'look'; picture: ImageBitmap; time: number }
export type Answer =
  | { type: 'ready'; with: 'GPU' | 'CPU' }
  | { type: 'hands'; time: number; seen: Seen[] }
  | { type: 'failed'; why: string }

let finder: HandLandmarker | null = null
let clock = 0

self.onmessage = async ({ data }: MessageEvent<Ask>) => {
  try {
    if (data.type === 'start') {
      const files = await FilesetResolver.forVisionTasks(data.base, true)
      const open = (delegate: 'GPU' | 'CPU') =>
        HandLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetPath: `${data.base}/hand_landmarker.task`, delegate },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        })
      let which: 'GPU' | 'CPU' = 'GPU'
      try {
        finder = await open('GPU')
      } catch {
        which = 'CPU'
        finder = await open('CPU')
      }
      say({ type: 'ready', with: which })
      return
    }
    if (!finder) return data.picture.close()
    // The detector asks for times that always grow.
    clock = Math.max(clock + 1, Math.round(data.time * 1000))
    const result = finder.detectForVideo(data.picture, clock)
    data.picture.close()
    say({ type: 'hands', time: data.time, seen: read(result) })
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
