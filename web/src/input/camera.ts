import type { Seen } from './assign.ts'
import type { Answer, Ask } from './hands.worker.ts'
// oxlint-disable-next-line import/default -- Vite answers with the address of the worker, not with its code
import reader from './hands.worker.ts?worker&url'

export type Trouble = 'denied' | 'missing' | 'busy' | 'broken'

export interface Sight {
  /** When the light of this picture reached the camera, in seconds of the page. */
  time: number
  seen: Seen[]
  /** Average light of the picture, from 0 to 1. It is all that is kept of it. */
  light: number
}

const FILE = new URL(reader, import.meta.url).href

/**
 * A worker that starts from a file obeys the headers of the host, and some hosts send none. One that starts
 * from a few words of this page obeys the page, which may only talk to its own address.
 */
function underOurRules(): Worker {
  const words = URL.createObjectURL(new Blob([`import ${JSON.stringify(FILE)}`], { type: 'text/javascript' }))
  return new Worker(words, { type: 'module' })
}

/**
 * The camera. Its pictures go to a worker of this same page and are thrown away
 * there. There is nothing here that could send them anywhere, and the policy of
 * the page would not allow it.
 */
export class Camera {
  private readonly video = document.createElement('video')
  private worker = underOurRules()
  private stream: MediaStream | null = null
  private busy = false
  private closed = false
  private readonly report: (sight: Sight) => void
  /** Seconds from the light to the answer, smoothed. */
  path = 0.08
  pictures = 0
  engine = ''

  constructor(report: (sight: Sight) => void) {
    this.report = report
  }

  async open(): Promise<Trouble | null> {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60, min: 15 }, facingMode: 'user' },
      })
    } catch (error) {
      const name = (error as DOMException).name
      this.close()
      if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied'
      return name === 'NotFoundError' || name === 'OverconstrainedError' ? 'missing' : 'busy'
    }
    this.video.muted = this.video.playsInline = true
    this.video.srcObject = this.stream
    try {
      await Promise.all([this.video.play(), this.startWorker()])
    } catch {
      this.close()
      return 'broken'
    }
    this.next()
    return null
  }

  /** The light of the camera goes off here. */
  close(): void {
    this.closed = true
    this.stream?.getTracks().forEach((track) => track.stop())
    this.video.srcObject = null
    this.worker.terminate()
  }

  private startWorker(again = true): Promise<void> {
    return new Promise((resolve, reject) => {
      const wait = setTimeout(() => reject(new Error('the detector did not start')), 30_000)
      this.worker.onerror = () => {
        clearTimeout(wait)
        if (!again) return reject(new Error('the detector did not start'))
        // A browser that does not start workers from words still can from the file.
        this.worker.terminate()
        this.worker = new Worker(FILE, { type: 'module' })
        resolve(this.startWorker(false))
      }
      this.worker.onmessage = ({ data }: MessageEvent<Answer>) => {
        if (data.type === 'ready') {
          clearTimeout(wait)
          this.engine = data.with
          return resolve()
        }
        if (data.type === 'failed') {
          this.busy = false
          return reject(new Error(data.why))
        }
        this.busy = false
        this.pictures++
        this.path += (performance.now() / 1000 - data.time - this.path) * 0.05
        this.report({ time: data.time, seen: data.seen, light: data.light })
      }
      this.ask({ type: 'start', base: new URL('vision', document.baseURI).href })
    })
  }

  private next(): void {
    if (this.closed) return
    this.video.requestVideoFrameCallback(async (now, about) => {
      this.next()
      // If the last picture is still being looked at, this one is dropped: an old answer is worse than none.
      if (this.busy || this.closed) return
      this.busy = true
      const time = (about.captureTime ?? now) / 1000
      try {
        const picture = await createImageBitmap(this.video)
        this.ask({ type: 'look', picture, time }, [picture])
      } catch {
        this.busy = false
      }
    })
  }

  private ask(question: Ask, give: Transferable[] = []): void {
    this.worker.postMessage(question, give)
  }
}
