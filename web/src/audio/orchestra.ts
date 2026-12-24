import bankFile from './bank.json' with { type: 'json' }
import { applause, hall } from './room.ts'

/** `speaks` is measured in each recording: seconds until it reaches half of its loudness, when the ear says "now". */
interface Recording { midi: number; layer: 'p' | 'f'; tune: number; speaks: number; loop?: [number, number] }
type Bank = Record<string, Recording[]>
const BANK = bankFile as unknown as Bank

/** A note that is asked for too late enters in the middle of its attack, this quickly, so that it is still in time. */
const SLIDE = 0.006
/** Loudness of each instrument inside the whole, set by ear against the full score. */
const MIX: Record<string, number> = {
  violin: 0.62, viola: 0.62, cello: 0.8, bass: 0.95, flute: 0.34, oboe: 0.32, bassoon: 0.5, horn: 0.5, trumpet: 0.36, timpani: 0.85,
}
/** Where each section sits, from left to right. */
const SEAT = { violins: -0.5, winds: -0.15, drums: 0.08, brass: 0.3, low: 0.5 } as Record<string, number>

export interface Voice { release(time: number, seconds?: number): void }

interface Desk { soft: GainNode; loud: GainNode; front: GainNode }

/**
 * Recorded instruments. Each note is played by two recordings at once, a soft
 * one and a loud one, and the hand mixes them while they sound: a crescendo
 * changes the colour of the notes already in the air, not only their volume.
 */
export class Orchestra {
  readonly context: AudioContext
  private readonly buffers = new Map<string, AudioBuffer>()
  private readonly desks = new Map<string, Desk>()
  private readonly out: GainNode
  private readonly stage: GainNode
  private crowd: AudioBuffer | null = null
  readonly attack = Math.max(...Object.values(BANK).flat().map((r) => r.speaks))
  /** How late the last notes were asked for, in seconds. Zero is in time. */
  readonly late: number[] = []

  constructor(context: AudioContext, sections: readonly string[]) {
    this.context = context
    this.out = context.createGain()
    const limiter = new DynamicsCompressorNode(context, { threshold: -9, knee: 9, ratio: 5, attack: 0.004, release: 0.18 })
    this.out.connect(limiter).connect(context.destination)
    this.stage = context.createGain()
    this.stage.connect(this.out)
    const room = new ConvolverNode(context, { buffer: hall(context) })
    const wet = new GainNode(context, { gain: 0.34 })
    this.stage.connect(room).connect(wet).connect(this.out)
    for (const id of sections) {
      const soft = context.createGain()
      const loud = context.createGain()
      const front = context.createGain()
      const seat = new StereoPannerNode(context, { pan: SEAT[id] ?? 0 })
      soft.connect(front)
      loud.connect(front)
      front.connect(seat).connect(this.stage)
      this.desks.set(id, { soft, loud, front })
    }
    this.level(0.5)
  }

  /** Brings the recordings. `done` goes from 0 to 1. */
  async load(done: (share: number) => void = () => {}, base = 'samples/'): Promise<void> {
    const names = Object.entries(BANK).flatMap(([id, rows]) => rows.map((r) => `${id}-${r.midi}${r.layer}`))
    let ready = 0
    await Promise.all(names.map(async (name) => {
      const answer = await fetch(`${base}${name}.webm`)
      if (!answer.ok) throw new Error(`The recording ${name} did not arrive (${answer.status})`)
      this.buffers.set(name, await this.context.decodeAudioData(await answer.arrayBuffer()))
      done(++ready / names.length)
    }))
  }

  /** 0 very soft, 1 very loud: 30 decibels between them, and from one colour to the other. */
  level(value: number): void {
    const loudness = 10 ** ((-30 * (1 - value)) / 20)
    const mix = Math.max(0, Math.min(1, (value - 0.2) / 0.55))
    for (const { soft, loud } of this.desks.values()) {
      this.glide(soft.gain, loudness * Math.cos((mix * Math.PI) / 2), 0.03)
      this.glide(loud.gain, loudness * Math.sin((mix * Math.PI) / 2), 0.03)
    }
  }

  /** One section steps forward, the others make room. Null puts them level again. */
  feature(section: string | null): void {
    for (const [id, desk] of this.desks) this.glide(desk.front.gain, section === null ? 1 : id === section ? 1.7 : 0.75, 0.12)
  }

  play(section: string, instrument: string, midi: number, time: number): Voice {
    const desk = this.desks.get(section)!
    const ring = instrument === 'timpani'
    const now = this.context.currentTime
    let begins = now
    const voices = (['p', 'f'] as const).map((layer) => {
      const { recording, buffer } = this.nearest(instrument, midi, layer)
      const source = this.context.createBufferSource()
      source.buffer = buffer
      source.playbackRate.value = 2 ** ((midi - recording.midi - recording.tune) / 12)
      if (recording.loop) {
        source.loop = true
        ;[source.loopStart, source.loopEnd] = recording.loop
      }
      const loudness = MIX[instrument] ?? 0.5
      const gain = new GainNode(this.context, { gain: loudness })
      source.connect(gain).connect(layer === 'p' ? desk.soft : desk.loud)
      const start = time - recording.speaks
      const late = Math.max(0, now - start)
      if (late) {
        gain.gain.setValueAtTime(0, now)
        gain.gain.linearRampToValueAtTime(loudness, now + SLIDE)
      }
      source.start(start + late, Math.min(late, recording.speaks))
      begins = Math.max(begins, start + late)
      this.late.push(late)
      if (this.late.length > 200) this.late.shift()
      return { source, gain }
    })
    let over = false
    return {
      release: (at, seconds = ring ? 0.35 : 0.07) => {
        if (over) return
        over = true
        const from = Math.max(this.context.currentTime, at, begins + 0.03)
        for (const { source, gain } of voices) {
          gain.gain.setTargetAtTime(0, from, seconds)
          source.stop(from + seconds * 7)
        }
      },
    }
  }

  /** The room claps. */
  clap(): void {
    this.crowd ??= applause(this.context)
    const source = new AudioBufferSourceNode(this.context, { buffer: this.crowd })
    const gain = new GainNode(this.context, { gain: 0.5 })
    source.connect(gain).connect(this.out)
    source.start()
  }

  mute(silent: boolean): void {
    this.glide(this.out.gain, silent ? 0 : 1, 0.03)
  }

  private nearest(instrument: string, midi: number, layer: 'p' | 'f'): { recording: Recording; buffer: AudioBuffer } {
    const rows = BANK[instrument]!
    const own = rows.filter((r) => r.layer === layer)
    const best = (list: Recording[]) => list.reduce((a, b) => (Math.abs(b.midi - midi) < Math.abs(a.midi - midi) ? b : a))
    let recording = best(own.length ? own : rows)
    // Some notes were only recorded softly. Better the right note than the right layer.
    const any = best(rows)
    if (Math.abs(recording.midi - midi) > Math.abs(any.midi - midi) + 3) recording = any
    return { recording, buffer: this.buffers.get(`${instrument}-${recording.midi}${recording.layer}`)! }
  }

  private glide(param: AudioParam, value: number, seconds: number): void {
    param.setTargetAtTime(value, this.context.currentTime, seconds)
  }
}
