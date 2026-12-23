import { HeardAt } from './audio/clock.ts'
import { Orchestra } from './audio/orchestra.ts'
import { Concert, type View } from './concert.ts'
import { CONDUCTOR, VISITOR } from './gestures/podium.ts'
import type { Frame } from './gestures/types.ts'
import { Ghost } from './ghost/ghost.ts'
import { HandKeeper } from './input/assign.ts'
import { Camera, type Sight } from './input/camera.ts'
import { SECTIONS } from './score/score.ts'
import { SIGN, tempoWord } from './stage/notation.ts'
import { poster } from './stage/poster.ts'
import { Scene } from './stage/scene.ts'
import { WORDS, type Language, type Word } from './words.ts'

type Way = 'camera' | 'pointer' | 'ghost'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const query = new URLSearchParams(location.search)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const touch = matchMedia('(pointer: coarse)').matches

/** The page's own clock stops during a pause, so nobody has to know that there was one. */
let away = 0
let pausedAt: number | null = null
const seconds = () => (pausedAt ?? performance.now() / 1000) - away

let language: Language = (query.get('l') as Language) || (localStorage.getItem('language') as Language) || (navigator.language.startsWith('es') ? 'es' : 'en')
if (!(language in WORDS)) language = 'en'
const word = (key: Word) => WORDS[language][key]

const scene = new Scene($<HTMLCanvasElement>('hall'), calm)
let context: AudioContext | null = null
let orchestra: Orchestra | null = null
let arrival: Promise<void> | null = null
let heardAt: HeardAt | null = null
let concert: Concert | null = null
let camera: Camera | null = null
let ghost: { conductor: Ghost; since: number } | null = null
let keeper = new HandKeeper()
let view: View | null = null
let way: Way = 'pointer'
let paused = false
let silent = false
let hands: Pick<Frame, 'baton' | 'other'> = { baton: null, other: null }
const pointer = { x: 0.7, y: 0.45, seen: false }

/* ---------- words ---------- */

function speak(): void {
  document.documentElement.lang = language
  for (const e of document.querySelectorAll<HTMLElement>('[data-w]')) e.textContent = word(e.dataset.w as Word)
  for (const b of document.querySelectorAll<HTMLElement>('[data-l]')) b.setAttribute('aria-pressed', String(b.dataset.l === language))
  $('pointer').textContent = word(touch ? 'finger' : 'mouse')
  $('stage').setAttribute('aria-label', word('stage'))
  buttons.forEach((b, i) => (b.textContent = word(SECTIONS[i]!)))
  room()
}

const buttons = SECTIONS.map((_, i) => {
  const b = document.createElement('button')
  b.setAttribute('aria-pressed', 'false')
  b.onclick = () => concert?.toggle(i, seconds())
  return b
})

function measure(): void {
  scene.resize()
  const { W, height, tall, stands } = scene.layout
  // The keyboard goes through the sections from left to right.
  $('stage').append(...[...buttons].sort((a, b) => stands[buttons.indexOf(a)]!.x - stands[buttons.indexOf(b)]!.x))
  buttons.forEach((b, i) => {
    b.style.left = `${stands[i]!.x}px`
    b.style.setProperty('--top', `${stands[i]!.foot}px`)
    b.style.setProperty('--wide', `${W * (tall ? 0.31 : 0.185)}px`)
    b.style.setProperty('--high', `${height * (tall ? 1.05 : 1.35)}px`)
  })
  room()
}

/** The words of the first screen change with the language and the screen, and the orchestra fits what they leave. */
function room(): void {
  if (document.body.dataset.act !== 'lobby') return
  scene.leaveRoom(document.querySelector('.lead')!.getBoundingClientRect().bottom, document.querySelector('.podium')!.getBoundingClientRect().top)
}

/* ---------- lessons: one at a time, and each goes away once it is learnt ---------- */

const lessons = { bigger: false, still: false, call: false, fist: false }
let told: { word: Word; until: number } | null = null
let direction: Word | null = null

function lesson(now: number, v: View): Word | null {
  if (v.act !== 'playing') return null
  if (way === 'camera' && !hands.baton && now - lastHand > 1.2) return lastHand ? 'lost' : 'dark'
  if (v.mood === 'waiting' || v.mood === 'preparing') return way === 'camera' ? 'startCamera' : touch ? 'startFinger' : 'startMouse'
  if (v.mood === 'silent') return 'silent'
  if (v.mood === 'holding') {
    lessons.still = true
    return 'holding'
  }
  if (way === 'ghost') return null
  if (told && now < told.until) return told.word
  told = null
  const tell = (key: keyof typeof lessons, w: Word, from: number) => {
    if (lessons[key] || v.beat < from) return false
    lessons[key] = true
    told = { word: w, until: now + 5 }
    return true
  }
  if (tell('bigger', 'bigger', 5) || tell('still', 'still', 17) || tell('call', way === 'camera' ? 'callCamera' : 'callMouse', 30) || (way === 'camera' && tell('fist', 'fist', 64))) return told!.word
  return null
}

function say(w: Word | null): void {
  if (w === direction) return
  direction = w
  $('direction').textContent = w ? word(w) : ''
}

let tempoAt = 0
function showTempo(now: number, v: View): void {
  if (now - tempoAt < 0.4) return
  tempoAt = now
  const bpm = Math.round(60 / v.period)
  const started = v.mood !== 'waiting' && v.mood !== 'preparing'
  $('tempo').innerHTML = started ? `${tempoWord(bpm)} <i>${SIGN.quarter}</i> = ${bpm}` : 'Allegro assai'
}

/* ---------- the four ways in ---------- */

function sound(): Promise<void> {
  if (!context) {
    context = new AudioContext({ latencyHint: 'interactive' })
    orchestra = new Orchestra(context, SECTIONS)
    heardAt = new HeardAt(context)
  }
  void context.resume()
  scene.ready = 0.02
  arrival ??= orchestra!.load((share) => (scene.ready = Math.max(scene.ready, share)))
  return arrival.catch((error) => {
    arrival = null
    scene.ready = 1
    throw error
  })
}

const note = (w: Word) => {
  $('note').dataset.w = w
  $('note').textContent = word(w)
}

async function enter(by: Way): Promise<void> {
  const ways = document.querySelectorAll<HTMLButtonElement>('.ways button')
  ways.forEach((b) => (b.disabled = true))
  way = by
  try {
    note(by === 'camera' ? 'asking' : 'loading')
    const music = sound()
    if (by === 'camera') {
      music.catch(() => {})
      camera = new Camera(see)
      const trouble = await camera.open()
      if (trouble) {
        camera = null
        scene.ready = 1
        note(trouble)
        return
      }
      note('loading')
    }
    await music
    begin()
  } catch {
    camera?.close()
    camera = null
    note('offline')
  } finally {
    ways.forEach((b) => (b.disabled = false))
  }
}

function begin(): void {
  const lead = query.get('lead') === 'conductor' ? CONDUCTOR : VISITOR
  const left = $<HTMLInputElement>('lefty').checked
  keeper = new HandKeeper(left ? 'left' : 'right')
  concert = new Concert(orchestra!, (time) => heardAt!.at(time + away), (x, y) => scene.sectionAt(x, y), lead)
  view = null
  hands = { baton: null, other: null }
  pointer.seen = false
  resting = null
  tappedAt = -9
  lastHand = 0
  if (way === 'ghost') ghost = { conductor: new Ghost(scene.aim), since: seconds() }
  act('playing')
  $('pause').focus({ preventScroll: true })
}

function act(name: 'lobby' | 'playing' | 'ending'): void {
  document.body.dataset.act = name
  room()
  document.querySelector<HTMLElement>('.ending')!.hidden = name !== 'ending'
}

function leave(): void {
  camera?.close()
  camera = null
  ghost = null
  concert?.cut(seconds())
  concert = null
  view = null
  hands = { baton: null, other: null }
  pause(false)
  say(null)
  note('privacy')
  act('lobby')
}

/* ---------- hands ---------- */

let lastHand = 0

/** The camera sees less than the arms can reach, so the middle of the picture is the whole screen. */
const wide = (v: number, from: number, to: number) => Math.max(0.02, Math.min(0.98, (v - from) / (to - from)))

function see({ time: taken, seen }: Sight): void {
  const time = taken - away
  const { baton, other } = keeper.next(time, seen)
  if (!concert || paused) return
  const left = keeper.side === 'left'
  if (baton) lastHand = time
  // The free hand reaches the whole orchestra without crossing in front of the body.
  const reach = other && (left ? wide(other.x, 0.45, 0.95) : wide(other.x, 0.05, 0.55))
  const free = other && { x: reach!, y: wide(other.y, 0.12, 0.88), fist: other.fist }
  hands = { baton: baton && { x: wide(baton.x, 0.08, 0.92), y: baton.y, fist: baton.fist }, other: free }
  concert.adjust(camera!.path + heardAt!.delay, lead())
  advance({ time, baton, other: free })
}

const lead = () => (query.get('lead') === 'conductor' ? CONDUCTOR.lead : VISITOR.lead)

function advance(frame: Frame): void {
  const before = view
  view = concert!.step(frame)
  // Between two drawings there may be more than one picture of the camera.
  if (before && !drawn) view = { ...view, events: [...before.events, ...view.events], struck: view.struck.map((s, i) => s || before.struck[i]!) }
  drawn = false
}

/* ---------- each drawing ---------- */

let drawn = true
let endAt = 0
const pace: number[] = []

function frame(): void {
  requestAnimationFrame(frame)
  const now = seconds()
  pace.push(now)
  while (pace.length && now - pace[0]! > 1) pace.shift()
  if (concert && !paused) {
    if (way === 'pointer') {
      hands = { baton: pointer.seen ? { x: pointer.x, y: pointer.y, fist: 0 } : beaten(now), other: null }
      concert.adjust(heardAt!.delay + 0.02, lead())
      advance({ time: now, baton: pointer.seen ? hands.baton : null, other: null })
    } else if (way === 'ghost') {
      const f = ghost!.conductor.at(now - ghost!.since)
      hands = f
      concert.adjust(heardAt!.delay + 0.02, lead())
      advance({ ...f, time: now })
    }
  }
  if (view) {
    say(paused ? 'paused' : lesson(now, view))
    showTempo(now, view)
    view.awake.forEach((awake, i) => {
      const pressed = String(awake)
      if (buttons[i]!.getAttribute('aria-pressed') !== pressed) buttons[i]!.setAttribute('aria-pressed', pressed)
    })
    if (view.act === 'applause' && !endAt) endAt = now + 2.4
    if (endAt && now > endAt) finish()
  }
  scene.draw(now, view, { ...(document.body.dataset.act === 'lobby' ? invitation(now) : hands), left: concert ? keeper.side === 'left' : $<HTMLInputElement>('lefty').checked })
  if (view) {
    view = { ...view, events: [], struck: view.struck.map(() => false) }
    drawn = true
  }
  if (!$('gauge').hidden) gauge()
}

let tappedAt = -9
/** With the keyboard there is no hand to follow, so the baton does what the key says. */
function beaten(now: number): Frame['baton'] {
  const since = now - tappedAt
  const dip = calm ? 0 : since < 0.07 ? since / 0.07 : Math.max(0, 1 - (since - 0.07) / 0.3) ** 2
  return { x: scene.layout.tall ? 0.72 : 0.6, y: (scene.layout.tall ? 0.33 : 0.36) + dip * 0.07, fist: 0 }
}

/** Before anybody plays, the baton shows how. */
function invitation(now: number): Pick<Frame, 'baton' | 'other'> {
  const { tall, low } = scene.layout
  const x = tall ? 0.72 : low ? 0.46 : 0.6
  const y = tall ? 0.36 : 0.4
  if (calm) return { baton: { x, y, fist: 0 }, other: null }
  const beat = now / 0.82
  const part = beat % 1
  const up = part < 0.5 ? 1 - (1 - part * 2) ** 2.2 : 1 - ((part - 0.5) * 2) ** 2.4
  return { baton: { x: x + Math.sin(beat * Math.PI) * 0.022, y: y + 0.07 - up * 0.14, fist: 0 }, other: null }
}

function finish(): void {
  endAt = 0
  camera?.close()
  camera = null
  const w = { title: word('posterTitle'), line: word('posterLine'), lasted: word('lasted'), tempo: word('tempo'), held: word('held'), called: word('called'), music: word('music') }
  const picture = poster(concert!.journey, w, Object.fromEntries(SECTIONS.map((id) => [id, word(id)])))
  picture.toBlob((blob) => {
    const image = $<HTMLImageElement>('poster')
    if (image.src) URL.revokeObjectURL(image.src)
    image.src = URL.createObjectURL(blob!)
    image.alt = `${word('posterTitle')}. ${word('posterLine')}`
  })
  concert = null
  view = null
  ghost = null
  hands = { baton: null, other: null }
  say(null)
  act('ending')
  $('done').focus({ preventScroll: true })
}

/* ---------- desk ---------- */

function pause(on: boolean): void {
  if (paused === on) return
  paused = on
  $('pause').dataset.w = on ? 'resume' : 'pause'
  $('pause').textContent = word(on ? 'resume' : 'pause')
  if (on) {
    pausedAt = performance.now() / 1000
    void context?.suspend()
    camera?.close()
    camera = null
    return
  }
  away += performance.now() / 1000 - pausedAt!
  pausedAt = null
  void context?.resume()
  if (way !== 'camera' || !concert) return
  camera = new Camera(see)
  void camera.open().then((trouble) => {
    if (!trouble) return
    leave()
    note(trouble)
  })
}

function mute(): void {
  silent = !silent
  orchestra?.mute(silent)
  $('mute').setAttribute('aria-pressed', String(silent))
  $('mute').dataset.w = silent ? 'unmute' : 'mute'
  $('mute').textContent = word(silent ? 'unmute' : 'mute')
}

/** D shows the numbers behind the stage. */
function gauge(): void {
  const ms = (s: number) => `${Math.round(s * 1000)} ms`
  $('gauge').textContent = [
    `screen ${pace.length} fps`,
    camera ? `camera to answer ${ms(camera.path)} (${camera.engine})` : `hands: ${way}`,
    heardAt ? `speaker ${ms(heardAt.delay)}` : '',
    view ? `beat ${view.beat.toFixed(2)}  ${Math.round(60 / view.period)} bpm  ${view.mood}  level ${view.level.toFixed(2)}` : '',
  ].filter(Boolean).join('\n')
}

$('camera').onclick = () => void enter('camera')
$('pointer').onclick = () => void enter('pointer')
$('watch').onclick = () => void enter('ghost')
$('pause').onclick = () => pause(!paused)
$('mute').onclick = mute
$('leave').onclick = leave
$('home').onclick = () => { note('privacy'); act('lobby') }
$('once').onclick = () => void enter(way)
$('download').onclick = () => {
  const a = document.createElement('a')
  a.href = $<HTMLImageElement>('poster').src
  a.download = 'air-orchestra.png'
  a.click()
}
for (const b of document.querySelectorAll<HTMLElement>('[data-l]'))
  b.onclick = () => {
    language = b.dataset.l as Language
    localStorage.setItem('language', language)
    speak()
  }

let resting: { x: number; y: number } | null = null
const track = (e: PointerEvent) => {
  // The finger covers what it touches, so the glove goes a little above it.
  pointer.x = Math.max(0.02, Math.min(0.98, e.clientX / innerWidth))
  pointer.y = (e.clientY - (e.pointerType === 'touch' ? 70 : 0)) / innerHeight
  // A mouse that trembles on the table does not take the baton from the keyboard.
  if (resting && Math.hypot(pointer.x - resting.x, pointer.y - resting.y) < 0.06) return
  resting = null
  pointer.seen = true
}
addEventListener('pointermove', track)
$('hall').addEventListener('pointerdown', track)
addEventListener('keydown', (e) => {
  if (e.key === 'd' && !e.repeat) $('gauge').hidden = !$('gauge').hidden
  if (!concert || e.repeat || e.ctrlKey || e.metaKey) return
  const now = seconds()
  if (e.key === 'Escape') leave()
  else if (e.key === ' ' && !paused) {
    // The space bar is the baton, also when a button has the focus.
    e.preventDefault()
    concert.tap(now)
    tappedAt = now
    if (pointer.seen) resting = { x: pointer.x, y: pointer.y }
    pointer.seen = false
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault()
    concert.nudge(e.key === 'ArrowUp' ? 0.12 : -0.12)
  } else if (e.key >= '1' && e.key <= '5') [...$('stage').querySelectorAll('button')][Number(e.key) - 1]!.click()
  else if (e.key === 'c') concert.cut(now)
  else if (e.key === 'p') pause(!paused)
  else if (e.key === 'm') mute()
})
addEventListener('keyup', (e) => { if (e.key === ' ' && concert) e.preventDefault() })
addEventListener('resize', measure)
document.addEventListener('visibilitychange', () => { if (document.hidden && concert) pause(true) })

speak()
measure()
await document.fonts.load('40px Bravura', SIGN.clef)
void document.fonts.load('700 40px "Old Standard TT"')
void document.fonts.load('italic 40px "Old Standard TT"')
requestAnimationFrame(frame)
