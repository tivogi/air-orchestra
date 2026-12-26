import { FirstLesson, type By, type Hands, type Lesson, type Step } from './lesson.ts'
import { Lessons } from './lessons.ts'
import { Lookout, type Look, type Trouble } from './lookout.ts'
import type { Word } from './words.ts'

/** Something to do, in few words, and what will happen, or how to do it better. */
export interface Advice {
  word: Word | null
  line: Word | null
  lesson: Lesson | null
  /** The camera does not see the hand: draw where to stand. */
  lost: boolean
}

const SILENCE: Advice = { word: null, line: null, lesson: null, lost: false }

const ASK: Record<Step, Record<By, Word>> = {
  show: { camera: 'showCamera', mouse: 'showMouse', finger: 'showFinger', keys: 'bounceKeys' },
  bounce: { camera: 'bounceCamera', mouse: 'bounceMouse', finger: 'bounceFinger', keys: 'bounceKeys' },
  faster: every('faster'),
  slower: every('slower'),
  bigger: { ...every('bigger'), keys: 'biggerKeys' },
  smaller: { ...every('smaller'), keys: 'smallerKeys' },
  still: { camera: 'stillCamera', mouse: 'stillMouse', finger: 'stillFinger', keys: 'stillKeys' },
  close: { ...every('closeCamera'), keys: 'closeKeys' },
}
const WHY: Record<Step, Word> = {
  show: 'showLine', bounce: 'bounceLine', faster: 'followLine', slower: 'followLine', bigger: 'biggerLine', smaller: 'smallerLine', still: 'stillLine', close: 'closeLine',
}
const GO: Record<By, Word> = { camera: 'goCamera', mouse: 'goMouse', finger: 'goFinger', keys: 'goKeys' }
const LOST: Partial<Record<Trouble, [Word, Word]>> = {
  dark: ['dark', 'darkLine'], near: ['near', 'nearLine'], edge: ['edge', 'edgeLine'], unseen: ['unseen', 'unseenLine'],
}
/** Seconds that they wait before the page says how to go on. Whoever stops on purpose does not need it. */
const PAUSE = 2.5
/** Seconds that a caption of the example stays. */
const CAPTION = 5

function every(word: Word): Record<By, Word> {
  return { camera: word, mouse: word, finger: word, keys: word }
}

/** Decides what to say and when: first what does not work, then the lesson, then the rest. */
export class Coach {
  private readonly lookout = new Lookout()
  private readonly tips: Lessons
  private lesson: FirstLesson | null
  private stoppedAt: number | null = null
  private caption: { word: Word; at: number } | null = null
  private readonly shown = new Set<Word>()

  constructor(tips: Lessons, teach: boolean) {
    this.tips = tips
    this.lesson = teach ? new FirstLesson() : null
  }

  get teaching(): boolean {
    return this.lesson !== null
  }

  teach(on: boolean): void {
    this.lesson = on ? new FirstLesson() : null
  }

  /** Silence asked with a key. */
  cut(): void {
    this.lesson?.cut()
  }

  next(hands: Hands, camera?: Look['camera']): Advice {
    const { time, view, by, baton } = hands
    if (view) this.tips.watch(view)
    const playing = view?.mood === 'playing'
    const trouble = this.lookout.next({ time, baton, beat: view?.events.some((e) => e.type === 'beat') ?? false, playing, camera })
    const lesson = this.lesson?.next(hands) ?? null
    if (this.lesson?.over) this.lesson = null
    if (view && view.act !== 'playing') return SILENCE
    const stopped = view?.mood === 'holding' || view?.mood === 'silent'
    if (!stopped) this.stoppedAt = null
    else this.stoppedAt ??= time
    const waiting = this.stoppedAt !== null && time - this.stoppedAt > PAUSE
    const lost = trouble && LOST[trouble]
    if (lost && !lesson?.well) return { word: lost[0], line: lost[1], lesson, lost: true }
    const clumsy = trouble === 'sideways' || trouble === 'tiny' ? trouble : null
    if (lesson) return { ...this.taught(lesson, hands, clumsy, waiting), lesson, lost: false }

    if (!view || view.mood === 'waiting' || view.mood === 'preparing') return { ...SILENCE, word: START[by], line: clumsy ?? (by === 'keys' ? 'bounceLineKeys' : 'bounceLine') }
    if (stopped) return { ...SILENCE, word: view.mood === 'silent' ? 'silent' : 'holding', line: clumsy ?? (view.mood === 'silent' || waiting ? GO[by] : null) }
    const word = this.tips.next(time, view.beat, by)
    return { ...SILENCE, word, line: word?.startsWith('call') ? 'callLine' : null }
  }

  private taught(lesson: Lesson, { by, view, other }: Hands, clumsy: Word | null, waiting: boolean): Pick<Advice, 'word' | 'line'> {
    if (lesson.well) return { word: 'well', line: null }
    const { step, stuck } = lesson
    if (!step) return { word: 'ready', line: view?.mood === 'playing' ? 'readyLine' : GO[by] }
    if (step === 'close' && by !== 'keys') {
      if (other) return { word: 'closeNow', line: stuck ? 'closeNowHelp' : 'closeLine' }
      return { word: 'closeCamera', line: stuck ? 'closeHelp' : null }
    }
    const word = ASK[step][by]
    if (step === 'bounce') {
      if (clumsy) return { word, line: clumsy }
      if (by === 'keys') return { word, line: 'bounceLineKeys' }
      return { word, line: !stuck || lesson.begun ? 'bounceLine' : by === 'camera' ? 'bounceHelpCamera' : 'bounceHelpMouse' }
    }
    if (step === 'show') return { word, line: by === 'finger' ? 'showLineFinger' : 'showLine' }
    // Whoever stopped to read has to start again before anything can change.
    return { word, line: step !== 'still' && waiting ? GO[by] : WHY[step] }
  }

  /** Captions for whoever only looks: what the hands of the example are doing. */
  explain({ time, view }: Pick<Hands, 'time' | 'view'>): Advice {
    if (!view || view.act !== 'playing') return SILENCE
    if (view.mood === 'holding') return { ...SILENCE, word: 'watchHold' }
    const now: Word | null = view.events.some((e) => e.type === 'cue') ? 'watchCall' : view.mood === 'playing' ? (view.level > 0.72 ? 'watchLoud' : 'watchBeat') : null
    if (now && !this.shown.has(now)) {
      this.shown.add(now)
      this.caption = { word: now, at: time }
    }
    return { ...SILENCE, word: this.caption && time - this.caption.at < CAPTION ? this.caption.word : null }
  }
}

const START: Record<By, Word> = { camera: 'startCamera', mouse: 'startMouse', finger: 'startFinger', keys: 'bounceKeys' }
