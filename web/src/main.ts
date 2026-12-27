import { HeardAt } from './audio/clock.ts'
import { Orchestra } from './audio/orchestra.ts'
import { Concert, type Journey, type View } from './concert.ts'
import { Coach, type Advice } from './coach.ts'
import { BEGINNER, CONDUCTOR, VISITOR } from './gestures/podium.ts'
import type { Frame } from './gestures/types.ts'
import { Ghost } from './ghost/ghost.ts'
import { HandKeeper } from './input/assign.ts'
import { Camera, type Sight } from './input/camera.ts'
import { Pointer, type Under } from './input/pointer.ts'
import type { By } from './lesson.ts'
import { Lessons } from './lessons.ts'
import { SECTIONS } from './score/score.ts'
import { SIGN, tempoWord } from './stage/notation.ts'
import { poster } from './stage/poster.ts'
import { Scene } from './stage/scene.ts'
import figures from './figures.json' with { type: 'json' }
import { WORDS, type Language, type Word } from './words.ts'

type Way = 'camera' | 'pointer' | 'ghost'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const query = new URLSearchParams(location.search)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const touch = matchMedia('(pointer: coarse)').matches
/** Seconds the orchestra goes on alone while a mouse or a finger is busy with something else. */
const BUSY = 4

/** The page's own clock stops during a pause, so nobody has to know that there was one. */
let skipped = 0
let pausedAt: number | null = null
const seconds = () => (pausedAt ?? performance.now() / 1000) - skipped

let language: Language = (query.get('l') as Language) || (localStorage.getItem('language') as Language) || (navigator.language.startsWith('es') ? 'es' : 'en')
if (!Object.hasOwn(WORDS, language)) language = 'en'
/** Figures in the words come from the evaluation (npm run report), never typed here. */
const word = (key: Word, more: Record<string, number> = {}) => WORDS[language][key].replace(/\{(\w+)\}/g, (_, name: string) => (more[name] ?? figures[name as keyof typeof figures]).toLocaleString(language))

const scene = new Scene($<HTMLCanvasElement>('hall'), calm)
const pointer = new Pointer(touch)
let lessons = new Lessons()
let coach = new Coach(lessons, false)
/** The first lesson is for whoever never finished it or skipped it here. */
let taught = localStorage.getItem('lesson') === 'done'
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
/** The space bar is the baton. */
let keyed = false
let paused = false
let silent = false
let ended: { journey: Journey; watched: boolean } | null = null
let hands: Pick<Frame, 'baton' | 'other'> = { baton: null, other: null }
/** The same hands where the camera or the pointer saw them, for whoever judges how they move. */
let raw: Pick<Frame, 'baton' | 'other'> = { baton: null, other: null }
let light = 1
let span = 0
let advice: Advice | null = null

/* ---------- words ---------- */

function speak(): void {
  document.documentElement.lang = language
  for (const e of document.querySelectorAll<HTMLElement>('[data-w]')) e.textContent = word(e.dataset.w as Word)
  for (const b of document.querySelectorAll<HTMLElement>('[data-l]')) b.setAttribute('aria-pressed', String(b.dataset.l === language))
  $('pointer').textContent = word(touch ? 'finger' : 'mouse')
  $('stage').setAttribute('aria-label', word('stage'))
  buttons.forEach((b, i) => (b.textContent = word(SECTIONS[i]!)))
  if (news) $('news').textContent = word(news)
  score = ''
  if (ended) souvenir()
  measure()
}

const buttons = SECTIONS.map((_, i) => {
  const b = document.createElement('button')
  b.setAttribute('aria-pressed', 'false')
  // A stroke that started and ended over a section was a stroke.
  b.onclick = () => { if (!pointer.dragged) call(i) }
  return b
})

function call(section: number): void {
  if (!concert || paused) return
  concert.toggle(section, seconds())
  lessons.learn('call')
}

function measure(): void {
  // Somebody who doubles the letters, or a very small screen, gets a first screen that scrolls.
  const letter = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16
  document.body.classList.toggle('large', letter > 1.3)
  document.body.classList.remove('flows')
  if (document.body.dataset.act === 'lobby') {
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
    const crowded = box('.lead').height > 0 && (box('.lead').bottom > box('.podium').top - 8 || (box('.lead').top < box('h1').bottom && box('.lead').left < box('h1').right))
    document.body.classList.toggle('flows', crowded || box('h1').bottom > box('.podium').top)
  }
  scene.resize()
  const { W, height, tall, stands, now, gap } = scene.layout
  // The words go next to the ball, which is where everybody is looking.
  document.body.style.setProperty('--beside', `${now + gap * 3}px`)
  document.body.style.setProperty('--lines', `${scene.top}px`)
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

let news: Word | null = null
/** What is happening, next to the button that started it. */
function tell(w: Word | null): void {
  news = w
  $('news').textContent = w ? word(w) : ''
  measure()
}

/** The first way offered is the one that works here. */
function offer(first: 'camera' | 'pointer'): void {
  for (const id of ['camera', 'pointer'] as const) {
    $(id).classList.toggle('go', id === first)
    $(id).classList.toggle('way', id !== first)
  }
}

const by = (): By => (way === 'camera' ? 'camera' : keyed ? 'keys' : touch ? 'finger' : 'mouse')

const said: Record<'direction' | 'why', Word | null> = { direction: null, why: null }
function say(id: 'direction' | 'why', w: Word | null): void {
  if (w === said[id]) return
  said[id] = w
  $(id).textContent = w ? word(w) : ''
}

/** One note for each step of the lesson. The ones that were done are filled. */
let score = ''
function showSteps(): void {
  const lesson = advice?.lesson ?? null
  const done = lesson ? lesson.at + (lesson.well ? 1 : 0) : 0
  const now = lesson ? `${lesson.at} ${done} of ${lesson.of} ${lesson.step !== null}` : way
  if (now === score) return
  score = now
  $('steps').hidden = !lesson
  $('skip').hidden = !lesson?.step
  $('learn').hidden = lesson !== null || way === 'ghost'
  document.body.classList.toggle('lesson', lesson !== null)
  if (!lesson) return
  $('notes').replaceChildren(...Array.from({ length: lesson.of }, (_, i) => {
    const note = document.createElement('i')
    note.textContent = i < done ? SIGN.black : SIGN.half
    note.className = i < done ? 'done' : ''
    return note
  }))
  $('notes').setAttribute('aria-label', word('step', { at: Math.min(lesson.at + 1, lesson.of), of: lesson.of }))
}

function teach(on: boolean): void {
  if (!concert || paused || way === 'ghost') return
  coach.teach(on)
  if (!on) learnt()
}

function learnt(): void {
  if (taught) return
  taught = true
  localStorage.setItem('lesson', 'done')
}

let tempoAt = 0
function showTempo(now: number, v: View | null): void {
  if (now - tempoAt < 0.4) return
  tempoAt = now
  const started = v && v.mood !== 'waiting' && v.mood !== 'preparing'
  const bpm = started ? 60 / v.period : 160
  const pulse = started ? v.pulse : 2
  // Until somebody gives a tempo, the one that Beethoven wrote.
  $('tempo').innerHTML = `${started ? tempoWord(bpm) : 'Allegro assai'} <i>${pulse === 2 ? SIGN.metronomeHalf : SIGN.quarter}</i> = ${Math.round(bpm / pulse)}`
}

/* ---------- the three ways in ---------- */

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

async function enter(chosen: Way, withKeys: boolean): Promise<void> {
  const ways = document.querySelectorAll<HTMLButtonElement>('.ways button')
  ways.forEach((b) => (b.disabled = true))
  way = chosen
  keyed = withKeys && way === 'pointer'
  const failed = (trouble: Word) => {
    scene.ready = 1
    camera?.close()
    camera = null
    if (way === 'camera') offer('pointer')
    act('lobby')
    tell(trouble)
    ways.forEach((b) => (b.disabled = false))
    back()
  }
  try {
    tell(way === 'camera' ? 'asking' : 'loading')
    const music = sound()
    if (way === 'camera') {
      music.catch(() => {})
      camera = new Camera(see)
      const trouble = await camera.open()
      if (trouble) {
        camera = null
        return failed(trouble)
      }
      tell('loading')
    }
    await music
    tell(null)
    begin()
  } catch {
    failed('offline')
  }
  ways.forEach((b) => (b.disabled = false))
}

/** The keyboard goes back to the button it came from. */
const back = () => $(way === 'ghost' ? 'watch' : way).focus({ preventScroll: true })

function begin(): void {
  const behind = $<HTMLInputElement>('behind').checked
  // Whoever studied music asks to be followed to the letter, and the example never stumbles.
  const exact = $<HTMLInputElement>('exact').checked || way === 'ghost'
  const manner = { ...(behind ? CONDUCTOR : exact ? VISITOR : BEGINNER), ...(way === 'pointer' ? { coast: BUSY } : {}) }
  // The example beats every quarter note.
  const pulse = way !== 'ghost' && $<HTMLInputElement>('two').checked ? 2 : 1
  keeper = new HandKeeper($<HTMLInputElement>('lefty').checked ? 'left' : 'right')
  concert = new Concert(orchestra!, (time) => heardAt!.at(time + skipped), (x, y) => scene.sectionAt(x, y), manner, pulse)
  view = null
  ended = null
  endAt = 0
  hands = raw = { baton: null, other: null }
  light = 1
  span = 0
  pointer.rest()
  tappedAt = -9
  ghost = way === 'ghost' ? { conductor: new Ghost(scene.aim), since: seconds() } : null
  lessons.again()
  coach = new Coach(lessons, !taught && way !== 'ghost')
  act('playing')
  $('direction').focus({ preventScroll: true })
}

function act(name: 'lobby' | 'playing' | 'ending'): void {
  document.body.dataset.act = name
  document.querySelector<HTMLElement>('.ending')!.hidden = name !== 'ending'
  measure()
}

/** Everything that belongs to one performance goes away. */
function clear(): void {
  camera?.close()
  camera = null
  ghost = null
  concert = null
  view = null
  endAt = 0
  hands = raw = { baton: null, other: null }
  advice = null
  say('direction', null)
  say('why', null)
  showSteps()
}

function leave(): void {
  concert?.cut(seconds())
  clear()
  pause(false)
  home()
}

/** Whoever comes next learns from the beginning. */
function home(): void {
  ended = null
  lessons = new Lessons()
  tell(null)
  act('lobby')
  back()
}

/* ---------- hands ---------- */

/** The camera sees less than the arms can reach, so the middle of the picture is the whole screen. */
const wide = (v: number, from: number, to: number) => Math.max(0.02, Math.min(0.98, (v - from) / (to - from)))

function see({ time: shot, seen, light: seenLight }: Sight): void {
  const time = shot - skipped
  const { baton, other, taken } = keeper.next(time, seen)
  raw = { baton, other }
  light = seenLight
  span = Math.max(0, ...seen.map(({ points }) => Math.max(...points.map((p) => p[1])) - Math.min(...points.map((p) => p[1]))))
  if (!concert || paused) return
  const left = keeper.side === 'left'
  // The free hand reaches the whole orchestra without crossing in front of the body.
  const reach = other && (left ? wide(other.x, 0.45, 0.95) : wide(other.x, 0.05, 0.55))
  const free = other && { x: reach!, y: wide(other.y, 0.12, 0.88), fist: other.fist }
  hands = { baton: baton && { x: wide(baton.x, 0.08, 0.92), y: baton.y, fist: baton.fist }, other: free }
  concert.adjust(camera!.path + heardAt!.delay)
  advance({ time, baton, other: free, taken })
}

function advance(frame: Frame): void {
  const before = view
  view = concert!.step(frame)
  // Between two drawings there may be more than one picture of the camera.
  if (before && !drawn) view = { ...view, events: [...before.events, ...view.events], struck: view.struck.map((s, i) => s || before.struck[i]!) }
  drawn = false
  for (const event of view.events) if (event.type === 'cue') lessons.learn('call')
}

/** One step of whoever conducts with a mouse, a finger or the keyboard. */
function point(now: number): void {
  // Before the music starts everything is an upbeat, wherever the hand is.
  const playing = view?.mood === 'playing' || view?.mood === 'holding'
  const away = playing && pointer.away
  const baton = pointer.seen ? { x: pointer.x, y: pointer.y, fist: 0 } : null
  if (baton) keyed = false
  hands = { baton: away ? null : (baton ?? (keyed ? beaten(now) : null)), other: null }
  raw = { baton: away ? null : baton, other: null }
  concert!.adjust(heardAt!.delay + 0.02)
  advance({ time: now, baton, other: null, away })
  if (view!.events.some((e) => e.type === 'beat')) pointer.landed()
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
    if (way === 'pointer') point(now)
    else if (way === 'ghost') {
      const f = ghost!.conductor.at(now - ghost!.since)
      hands = f
      concert.adjust(heardAt!.delay + 0.02)
      advance({ ...f, time: now })
    }
    const people = { time: now, view, by: by(), ...raw }
    advice = way === 'ghost' ? coach.explain(people) : coach.next(people, way === 'camera' ? { light, span } : undefined)
    if (advice.lesson && !advice.lesson.step) learnt()
    say('direction', advice.word)
    say('why', advice.line)
    showSteps()
    showTempo(now, view)
  }
  if (concert && paused) {
    say('direction', 'paused')
    say('why', null)
  }
  if (view) {
    view.awake.forEach((awake, i) => {
      const pressed = String(awake)
      if (buttons[i]!.getAttribute('aria-pressed') !== pressed) buttons[i]!.setAttribute('aria-pressed', pressed)
    })
    if (view.act === 'applause' && !endAt) endAt = now + 2.4
    if (endAt && now > endAt) finish()
  }
  const lobby = document.body.dataset.act === 'lobby'
  const lesson = concert && !paused ? advice?.lesson : null
  const showing = lesson?.step && !lesson.well ? { step: lesson.step, by: by(), since: lesson.since, begun: lesson.begun } : null
  scene.draw(now, view, {
    ...(lobby ? invitation(now) : hands), left: concert ? keeper.side === 'left' : $<HTMLInputElement>('lefty').checked,
    showing, lesson: lesson != null, lost: advice?.lost ?? false, tapped: pressed,
  })
  pressed = false
  if (view) {
    view = { ...view, events: [], struck: view.struck.map(() => false) }
    drawn = true
  }
  if (!$('gauge').hidden) gauge()
}

let tappedAt = -9
let pressed = false
/** With the keyboard there is no hand to follow, so the baton does what the key says, under the notes. */
function beaten(now: number): Frame['baton'] {
  const since = now - tappedAt
  const dip = calm ? 0 : since < 0.07 ? since / 0.07 : Math.max(0, 1 - (since - 0.07) / 0.3) ** 2
  return { x: scene.layout.tall ? 0.72 : 0.62, y: (scene.layout.tall ? 0.46 : 0.5) + dip * 0.06, fist: 0 }
}

/** Before anybody plays, the baton shows how. */
function invitation(now: number): Pick<Frame, 'baton' | 'other'> & { ball: number } {
  const { tall, low } = scene.layout
  const x = tall ? 0.8 : low ? 0.7 : 0.68
  const y = tall ? 0.37 : 0.42
  if (calm) return { baton: { x, y, fist: 0 }, other: null, ball: 0 }
  const beat = now / 0.82
  const part = beat % 1
  const up = part < 0.5 ? 1 - (1 - part * 2) ** 2.2 : 1 - ((part - 0.5) * 2) ** 2.4
  return { baton: { x: x + Math.sin(beat * Math.PI) * 0.022, y: y + 0.07 - up * 0.14, fist: 0 }, other: null, ball: up }
}

/* ---------- the end ---------- */

function finish(): void {
  ended = { journey: concert!.journey, watched: way === 'ghost' }
  clear()
  souvenir()
  act('ending')
  $('done').focus({ preventScroll: true })
}

let picture: File | null = null
/** The address goes in the picture, unless this copy only exists on this computer. */
const address = ['localhost', '127.0.0.1', ''].includes(location.hostname) ? '' : `, ${location.host}`

function souvenir(): void {
  const { journey, watched } = ended!
  $('done').textContent = word(watched ? 'watched' : 'done')
  $('doneLine').textContent = word(watched ? 'watchedLine' : 'doneLine')
  $('once').textContent = word(watched ? 'choose' : 'once')
  $('download').hidden = $('home').hidden = watched
  $('once').className = watched ? 'go' : 'way'
  const w = {
    title: word('posterTitle'), line: word('posterLine'), lasted: word('lasted'), tempo: word('tempo'), held: word('held'), called: word('called'),
    music: word('music'), signature: word('signature') + address,
  }
  poster(journey, w, Object.fromEntries(SECTIONS.map((id) => [id, word(id)]))).toBlob((blob) => {
    picture = new File([blob!], 'air-orchestra.png', { type: 'image/png' })
    const image = $<HTMLImageElement>('poster')
    if (image.src) URL.revokeObjectURL(image.src)
    image.src = URL.createObjectURL(picture)
    image.alt = `${w.title}. ${w.line}`
    // Phones hand the picture to other applications. Where that is not possible, it is saved.
    const can = !watched && navigator.canShare?.({ files: [picture] }) === true
    $('share').hidden = !can
    $('download').className = can ? 'way' : 'go'
  })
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
  skipped += performance.now() / 1000 - pausedAt!
  pausedAt = null
  void context?.resume()
  if (way !== 'camera' || !concert) return
  camera = new Camera(see)
  void camera.open().then((trouble) => {
    if (!trouble) return
    leave()
    offer('pointer')
    tell(trouble)
  })
}

function mute(): void {
  silent = !silent
  orchestra?.mute(silent)
  $('mute').dataset.w = silent ? 'unmute' : 'mute'
  $('mute').textContent = word(silent ? 'unmute' : 'mute')
}

/** D shows the numbers behind the stage. */
function gauge(): void {
  const ms = (s: number) => `${Math.round(s * 1000)} ms`
  const late = orchestra?.late ?? []
  $('gauge').textContent = [
    `screen ${pace.length} fps`,
    camera ? `camera to answer ${ms(camera.path)} (${camera.engine}), ${camera.pictures} pictures` : `hands: ${way}`,
    heardAt ? `speaker ${ms(heardAt.delay)}` : '',
    late.length ? `late notes ${late.filter((s) => s > 0.005).length} of the last ${late.length}, worst ${ms(Math.max(...late))}` : '',
    view ? `beat ${view.beat.toFixed(2)}  ${Math.round(60 / view.period)} bpm  ${view.mood}  level ${view.level.toFixed(2)}` : '',
  ].filter(Boolean).join('\n')
}

/** A click that came from the keyboard has no count. */
const typed = (e: MouseEvent) => e.detail === 0
$('camera').onclick = (e) => void enter('camera', typed(e))
$('pointer').onclick = (e) => void enter('pointer', typed(e))
$('watch').onclick = (e) => void enter('ghost', typed(e))
$('pause').onclick = () => pause(!paused)
$('mute').onclick = mute
$('leave').onclick = leave
$('skip').onclick = () => teach(false)
$('learn').onclick = () => teach(true)
$('home').onclick = home
$('once').onclick = (e) => (ended?.watched ? home() : void enter(way, typed(e)))
$('share').onclick = () => void navigator.share({ files: [picture!], title: 'Air Orchestra' }).catch(() => {})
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
    // The address says the same as the screen, so a link or a reload keeps the language.
    query.set('l', language)
    history.replaceState(null, '', `?${query}${location.hash}`)
    speak()
  }

const about = $<HTMLDialogElement>('about')
$('open').onclick = () => {
  about.showModal()
  $('aboutTitle').focus()
}
$('close').onclick = () => about.close()
about.onclick = (e) => { if (e.target === about) about.close() }
$<HTMLInputElement>('two').checked = query.get('in') === '2'
$<HTMLInputElement>('behind').checked = query.get('lead') === 'conductor'
$<HTMLInputElement>('exact').checked = query.get('follow') === 'exact'
/** Known only when it is published: VITE_REPO=https://… npm run build */
if (import.meta.env.VITE_REPO) {
  $<HTMLAnchorElement>('code').href = import.meta.env.VITE_REPO
  $('code').parentElement!.hidden = false
}

const under = (e: PointerEvent): Under => {
  const target = e.target instanceof Element ? e.target : null
  return target?.closest('.stage button') ? 'section' : target?.closest('.desk, .top') ? 'desk' : null
}
const screen = () => ({ width: innerWidth, height: innerHeight })
addEventListener('pointermove', (e) => pointer.move(e.clientX, e.clientY, under(e), screen()))
addEventListener('pointerdown', (e) => pointer.press(e.clientX, e.clientY, under(e), screen()))
addEventListener('pointerup', () => pointer.lift())
addEventListener('pointercancel', () => pointer.lift())
// After a click the space bar goes back to being the baton.
$('stage').parentElement!.addEventListener('click', (e) => { if (!typed(e)) (document.activeElement as HTMLElement | null)?.blur() })
addEventListener('keydown', (e) => {
  if (about.open) return
  if (e.key === 'd' && !e.repeat) $('gauge').hidden = !$('gauge').hidden
  if (!concert || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
  const now = seconds()
  if (e.key === 'Escape') leave()
  else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault()
    if (paused || way !== 'pointer') return
    concert.tap(now)
    tappedAt = now
    pressed = true
    keyed = true
    pointer.rest()
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault()
    concert.nudge(e.key === 'ArrowUp' ? 0.12 : -0.12)
    lessons.learn('bigger')
  } else if (e.key >= '1' && e.key <= '5') call(buttons.indexOf([...$('stage').querySelectorAll('button')][Number(e.key) - 1]!))
  else if (e.key === 'c') {
    concert.cut(now)
    coach.cut()
  } else if (e.key === 'l') teach(!coach.teaching)
  else if (e.key === 'p') pause(!paused)
  else if (e.key === 'm') mute()
})
addEventListener('resize', measure)
document.addEventListener('visibilitychange', () => { if (document.hidden && concert) pause(true) })

speak()
await document.fonts.load('40px Signs', SIGN.clef)
measure()
void document.fonts.ready.then(measure)
void document.fonts.load('700 40px "Old Standard TT"')
void document.fonts.load('italic 40px "Old Standard TT"')
requestAnimationFrame(frame)
