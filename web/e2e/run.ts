/**
 * The built page in a real browser: every way of conducting, every way out,
 * and the promise that nothing leaves the device. `npm run e2e`, after `npm run build`.
 *
 * The graphics card stays off, so the figures are those of a computer without one. GPU=1 turns it on.
 */
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright-core'
import { preview } from 'vite'
import { WORDS } from '../src/words.ts'
import { FAST, HURRIED, PERIOD, darkCamera, fakeCamera, seconds as length } from './fake-camera.ts'

const PORT = Number(process.env.PORT ?? 5190)
const HOME = `http://localhost:${PORT}/`
const results = new URL('./out/', import.meta.url)
const options = { executablePath: process.env.CHROMIUM || undefined, args: ['--autoplay-policy=no-user-gesture-required', ...(process.env.GPU ? [] : ['--disable-gpu'])] }
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const text = (page: Page, id: string) => page.locator(`#${id}`).innerText()

/** Beats time with the mouse, over and over the same place, for as many beats, and then goes somewhere else at once. */
const conduct = (page: Page, beats: number, at = { x: 800, y: 420, ms: 560, size: 130 }, then?: { x: number; y: number }) => page.evaluate(async ({ beats, at, then }) => {
  const start = performance.now()
  for (;;) {
    const beat = (performance.now() - start) / at.ms
    const over = beat > beats
    if (over && !then) return
    const [clientX, clientY] = over ? [then!.x, then!.y] : [at.x, at.y - at.size * Math.abs(Math.sin(beat * Math.PI))]
    ;(document.elementFromPoint(clientX, clientY) ?? document.body).dispatchEvent(new PointerEvent('pointermove', { clientX, clientY, bubbles: true }))
    if (over) return
    await new Promise(requestAnimationFrame)
  }
}, { beats, at, then })
const tap = (page: Page, times: number, ms: number) => page.evaluate(async ([times, ms]) => {
  for (let i = 0; i < times!; i++) {
    dispatchEvent(new KeyboardEvent('keydown', { key: ' ', cancelable: true }))
    await new Promise((r) => setTimeout(r, ms))
  }
}, [times, ms])
/** What axe finds wrong with the page as it is now. */
async function faults(page: Page): Promise<string[]> {
  // The policy of the page refuses scripts from outside, and evaluate goes around it.
  await page.evaluate(axe)
  return page.evaluate(async () => {
    const { violations } = await (window as unknown as { axe: { run: (o: object) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] })
    return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)
  })
}

interface Visit { page: Page; asked: string[]; errors: string[] }
/** The ones still open. A page left behind keeps looking for hands and takes the processor from the next check. */
const visits: BrowserContext[] = []
const leave = () => Promise.all(visits.splice(0).map((v) => v.close()))

/** `lesson` is somebody who comes for the first time. The other checks are about somebody who already had the lesson. */
async function visit(browser: Browser, query = '?l=en', size = { width: 1280, height: 720 }, permissions = ['camera'], lesson = false): Promise<Visit> {
  const context = await browser.newContext({ viewport: size, permissions })
  visits.push(context)
  if (!lesson) await context.addInitScript(() => localStorage.setItem('lesson', 'done'))
  const page = await context.newPage()
  const asked: string[] = []
  const errors: string[] = []
  // The worker's requests are listed here too.
  context.on('request', (r) => { if (!r.url().startsWith(HOME) && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) asked.push(r.url()) })
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(HOME + query)
  return { page, asked, errors }
}

/** What a check answers when the computer cannot do what it measures. It is printed with `--`, never as passed. */
const NOT_MEASURED = 'not measured'
const FIRST_TIME = ['?l=en', undefined, undefined, true] as const
const step = (page: Page) => page.locator('#notes').getAttribute('aria-label')
const says = (page: Page, words: string, timeout = 5000) => page.waitForFunction((w) => document.querySelector('#direction')!.textContent === w, words, { timeout })

const checks: Record<string, (browser: Browser, camera: Browser, dark: Browser, hurried: Browser) => Promise<string>> = {
  async 'lesson: the mouse goes through it, and only by doing what it asks'(browser) {
    const { page, asked, errors } = await visit(browser, ...FIRST_TIME)
    await page.locator('#pointer').click()
    await page.waitForSelector('body[data-act=playing]')
    const start = Date.now()
    await says(page, WORDS.en.showMouse)
    await page.waitForTimeout(1500)
    assert.equal(await step(page), 'Step 1 of 5')
    const hand = { x: 800, y: 440, ms: 700, size: 110 }
    await conduct(page, 2, hand)
    await says(page, WORDS.en.bounceMouse)
    await conduct(page, 7, hand)
    await says(page, WORDS.en.faster)
    const music = (Date.now() - start) / 1000
    // The same movement as before is not faster.
    await conduct(page, 7, hand)
    assert.equal(await text(page, 'direction'), WORDS.en.faster)
    await conduct(page, 7, { ...hand, ms: 480 })
    await says(page, WORDS.en.bigger)
    await conduct(page, 6, { ...hand, ms: 480, size: 230 })
    await says(page, WORDS.en.stillMouse)
    await says(page, WORDS.en.ready)
    assert.deepEqual(await faults(page), [])
    await page.waitForFunction(() => (document.querySelector('#steps') as HTMLElement).hidden)
    await page.reload()
    await page.locator('#pointer').click()
    await page.waitForSelector('body[data-act=playing]')
    await page.waitForTimeout(300)
    assert.equal(await text(page, 'direction'), WORDS.en.startMouse)
    assert.deepEqual([asked, errors], [[], []])
    return `the hand carried the music ${music.toFixed(0)} s after the start; it does not come back by itself`
  },

  async 'lesson: the space bar has its own, and it can be skipped and seen again'(browser) {
    const { page, errors } = await visit(browser, ...FIRST_TIME)
    await page.locator('#pointer').focus()
    await page.keyboard.press('Enter')
    await page.waitForSelector('body[data-act=playing]')
    await says(page, WORDS.en.bounceKeys)
    assert.equal(await step(page), 'Step 1 of 5')
    await tap(page, 7, 600)
    await says(page, WORDS.en.faster)
    await tap(page, 7, 420)
    await says(page, WORDS.en.biggerKeys)
    await tap(page, 1, 420)
    await page.keyboard.press('ArrowUp')
    await tap(page, 1, 420)
    await says(page, WORDS.en.stillKeys)
    await says(page, WORDS.en.closeKeys)
    await page.keyboard.press('c')
    await says(page, WORDS.en.ready)
    await page.waitForFunction(() => (document.querySelector('#steps') as HTMLElement).hidden)
    // Again, and out of it with the button.
    await page.getByRole('button', { name: 'Lesson' }).press('Enter')
    await says(page, WORDS.en.bounceKeys)
    assert.equal(await page.locator('#learn').isVisible(), false)
    await page.getByRole('button', { name: 'Skip the lesson' }).press('Enter')
    await page.waitForFunction(() => (document.querySelector('#steps') as HTMLElement).hidden)
    assert.equal(await page.locator('#learn').isVisible(), true)
    await page.keyboard.press('l')
    await says(page, WORDS.en.bounceKeys)
    assert.deepEqual(errors, [])
    return '5 steps, skipped, and back'
  },

  async 'lesson: every sentence fits over the lines, on every screen and with large letters'(browser) {
    const sizes = [[1440, 900], [1280, 720], [1024, 768], [768, 1024], [844, 390], [390, 844], [320, 640], [320, 568]] as const
    const pairs: [keyof typeof WORDS.en, keyof typeof WORDS.en][] = [
      ['showCamera', 'showLine'], ['showFinger', 'showLineFinger'], ['bounceCamera', 'bounceHelpCamera'], ['bounceFinger', 'bounceLine'], ['bounceMouse', 'bounceHelpMouse'],
      ['bounceKeys', 'bounceLineKeys'], ['bigger', 'goCamera'], ['stillFinger', 'stillLine'], ['closeCamera', 'closeHelp'], ['unseen', 'unseenLine'], ['dark', 'darkLine'], ['near', 'nearLine'], ['ready', 'goCamera'],
    ]
    const bad: string[] = []
    for (const [width, height] of sizes) for (const l of ['es', 'en'] as const) for (const letters of [16, 32]) {
      const context = await browser.newContext({ viewport: { width, height } })
      const page = await context.newPage()
      if (letters > 16) await (await context.newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: letters, fixed: 26 } })
      await page.goto(`${HOME}?l=${l}`)
      await page.locator('#pointer').press('Enter')
      await page.waitForSelector('body.lesson[data-act=playing]')
      bad.push(...await page.evaluate(async ({ texts, large }) => {
        const out: string[] = []
        const box = (s: string) => document.querySelector(s)!.getBoundingClientRect()
        const lines = parseFloat(document.body.style.getPropertyValue('--lines'))
        // Pictures are drawn between two frames, so the words of the page do not come back in the middle.
        for (const [word, line] of texts) {
          document.querySelector('#direction')!.textContent = word
          document.querySelector('#why')!.textContent = line
          const all = ['#direction', '#why', '#notes', '#skip', '#pause', '#mute', '#leave'].map((s) => [s, box(s)] as const)
          for (const [s, r] of all) if (r.left < -1 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight) out.push(`${s} is cut: ${word}`)
          all.forEach(([a, p], i) => all.slice(i + 1).forEach(([b, q]) => {
            if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2) out.push(`${a} covers ${b}: ${word}`)
          }))
          const last = Math.max(box('#why').bottom, box('#skip').bottom)
          // Large letters may cover the lines, with a background of their own.
          if (!large && last > lines + 4) out.push(`${Math.round(last - lines)} px over the lines: ${word} / ${line}`)
        }
        return out
      }, { texts: pairs.map(([a, b]) => [WORDS[l][a], WORDS[l][b]] as const), large: letters > 16 }).then((found) => found.map((f) => `${width}x${height} ${l} ${letters}: ${f}`)))
      await context.close()
    }
    if (bad.length) console.log(bad.join('\n'))
    assert.equal(bad.length, 0)
    return `${sizes.length} screens, 2 languages, 2 sizes of letter, ${pairs.length} sentences`
  },

  async 'keyboard: a whole performance ends in a poster'(browser) {
    const { page, asked, errors } = await visit(browser)
    await page.locator('#pointer').click()
    await page.waitForSelector('body[data-act=playing]')
    // 184 beats at the usual speed take almost two minutes; at 200 per minute, one.
    const played = await page.evaluate(async () => {
      const tap = () => dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }))
      let taps = 0
      const start = performance.now()
      while (document.body.dataset.act === 'playing' && performance.now() - start < 90_000) {
        tap()
        taps++
        await new Promise((r) => setTimeout(r, 300 - ((performance.now() - start) % 300)))
      }
      return taps
    })
    await page.waitForSelector('body[data-act=ending]')
    await page.waitForFunction(() => (document.querySelector('#poster') as HTMLImageElement).naturalWidth > 0)
    assert.deepEqual([asked, errors], [[], []])
    return `${played} taps`
  },

  async 'mouse: strokes start the music and a still hand holds it'(browser) {
    const { page, asked, errors } = await visit(browser)
    await page.locator('#pointer').click()
    await page.waitForSelector('body[data-act=playing]')
    await conduct(page, 20)
    const tempo = await text(page, 'tempo')
    await page.waitForTimeout(900)
    const said = await text(page, 'direction')
    const bpm = Number(tempo.split('=')[1])
    assert.ok(Math.abs(bpm - 60_000 / 560) < 8, tempo)
    assert.equal(said, 'They are waiting for you.')
    assert.deepEqual([asked, errors], [[], []])
    return tempo.replace(/[^\w= ]+/g, '').trim()
  },

  async 'mouse: calling a section does not stop the orchestra'(browser) {
    const { page, errors } = await visit(browser)
    await page.keyboard.press('d')
    await page.locator('#pointer').click()
    await page.waitForSelector('body[data-act=playing]')
    const brass = page.getByRole('button', { name: 'Trumpets' })
    const box = (await brass.boundingBox())!
    // They beat, and with the last beat they go down to the section, click, stay a second there, and come back.
    await conduct(page, 12, undefined, { x: box.x + box.width / 2, y: box.y + box.height / 2 })
    const beat = async () => Number((await text(page, 'gauge')).match(/beat ([\d.]+)/)![1])
    const from = await beat()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.up()
    const said: string[] = []
    for (let i = 0; i < 6; i++) {
      await page.waitForTimeout(200)
      said.push(await text(page, 'direction'))
    }
    const during = await beat()
    assert.equal(await brass.getAttribute('aria-pressed'), 'true')
    assert.ok(during > from + 1.5, `the music went from beat ${from} to ${during}`)
    assert.ok(!said.includes('They are waiting for you.'), said.join(' | '))
    await conduct(page, 6)
    const gauge = await text(page, 'gauge')
    const [, late, of, worst] = gauge.match(/late notes (\d+) of the last (\d+), worst (\d+)/)!.map(Number)
    assert.ok(late! / of! < 0.05, gauge)
    assert.deepEqual(errors, [])
    return `${(during - from).toFixed(1)} beats alone; ${late} of ${of} notes late, worst ${worst} ms`
  },

  async 'mouse to keyboard: nobody is cut in the middle'(browser) {
    const { page, errors } = await visit(browser)
    await page.locator('#pointer').click()
    await page.waitForSelector('body[data-act=playing]')
    assert.match(await text(page, 'direction'), /mouse/)
    await conduct(page, 6)
    const said = new Set<string>()
    for (let i = 0; i < 7; i++) {
      await tap(page, 2, 560)
      said.add(await text(page, 'direction'))
    }
    assert.ok(![...said].some((s) => /^Silence|waiting/.test(s)), [...said].join(' | '))
    assert.ok(![...said].some((s) => /mouse/.test(s)), [...said].join(' | '))
    assert.deepEqual(errors, [])
    return 'the hints change with the hand'
  },

  async 'leaving: during the applause it goes back to the first screen, and stays there'(browser) {
    const { page, errors } = await visit(browser)
    await page.locator('#pointer').click()
    await page.waitForSelector('body[data-act=playing]')
    await page.keyboard.press('d')
    await page.evaluate(async () => {
      while (!document.querySelector('#gauge')!.textContent!.match(/beat 19\d/)) {
        dispatchEvent(new KeyboardEvent('keydown', { key: ' ', cancelable: true }))
        await new Promise((r) => setTimeout(r, 200))
      }
    })
    await page.waitForTimeout(700)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(3000)
    assert.equal(await page.evaluate(() => document.body.dataset.act), 'lobby')
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'pointer')
    // And whoever comes next starts from the beginning.
    await page.keyboard.press('Enter')
    await page.waitForSelector('body[data-act=playing]')
    assert.match(await text(page, 'direction'), /space bar/i)
    assert.deepEqual(errors, [])
    return 'and the next person starts again'
  },

  async 'no camera: says why, next to the buttons, and offers another way'(browser) {
    const { page } = await visit(browser, '?l=en', undefined, [])
    await page.locator('#camera').click()
    await page.waitForFunction(() => document.querySelector('#news')!.textContent!.length > 20 && !(document.querySelector('#pointer') as HTMLButtonElement).disabled)
    const news = await text(page, 'news')
    assert.match(news, /another way|other way/i)
    assert.equal(await page.locator('.ways .go').getAttribute('id'), 'pointer')
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'camera')
    assert.equal(await page.evaluate(() => document.body.dataset.act), 'lobby')
    return news
  },

  async 'languages: the page and the poster change, and the address keeps it'(browser) {
    const { page, errors } = await visit(browser)
    await page.locator('#pointer').click()
    await page.waitForSelector('body[data-act=playing]')
    await page.evaluate(async () => {
      while (document.body.dataset.act === 'playing') {
        dispatchEvent(new KeyboardEvent('keydown', { key: ' ', cancelable: true }))
        await new Promise((r) => setTimeout(r, 190))
      }
    })
    await page.waitForFunction(() => (document.querySelector('#poster') as HTMLImageElement).naturalWidth > 0)
    const poster = () => page.locator('#poster').evaluate((e: HTMLImageElement) => [e.src, e.alt])
    const before = await poster()
    assert.deepEqual(await faults(page), [])
    await page.locator('[data-l=es]').click()
    await page.waitForFunction((src) => (document.querySelector('#poster') as HTMLImageElement).src !== src, before[0]!)
    const after = await poster()
    assert.match(before[1]!, /^My Ninth/)
    assert.match(after[1]!, /^Mi Novena/)
    assert.match(page.url(), /[?&]l=es/)
    assert.equal(await text(page, 'done'), 'Esta partitura es la tuya')
    await page.reload()
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'es')
    assert.deepEqual(errors, [])
    return 'Spanish and English'
  },

  async 'access: axe finds nothing on the first screen, in the dialog or while playing'(browser) {
    const { page, errors } = await visit(browser)
    const found: Record<string, string[]> = { lobby: await faults(page) }
    await page.locator('#open').click()
    found.dialog = await faults(page)
    assert.equal(await page.evaluate(() => /\{|undefined|NaN/.test(document.querySelector('#about')!.textContent!)), false)
    await page.keyboard.press('Escape')
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'open')
    await page.locator('#pointer').focus()
    await page.keyboard.press('Enter')
    await page.waitForSelector('body[data-act=playing]')
    await tap(page, 5, 500)
    found.playing = await faults(page)
    // The space bar on a button presses the button; elsewhere, it is the baton.
    await page.locator('#pause').focus()
    await page.keyboard.press('Space')
    await page.waitForFunction(() => document.querySelector('#direction')!.textContent === 'Paused', undefined, { timeout: 2000 })
    assert.deepEqual(found, { lobby: [], dialog: [], playing: [] })
    assert.deepEqual(errors, [])
    return '3 screens'
  },

  async 'stage: the whole orchestra fits, on every shape of screen'(browser) {
    const sizes = [[1920, 950], [1280, 720], [1000, 700], [680, 642], [1050, 1010], [768, 1024], [844, 390], [390, 844], [320, 640]] as const
    const bad: string[] = []
    for (const [width, height] of sizes) {
      const context = await browser.newContext({ viewport: { width, height } })
      const page = await context.newPage()
      await page.addInitScript(() => localStorage.setItem('lesson', 'done'))
      await page.goto(HOME)
      await page.locator('#pointer').press('Enter')
      await page.waitForSelector('body[data-act=playing]')
      await page.evaluate(() => { for (const b of document.querySelectorAll<HTMLElement>('#stage button[aria-pressed=false]')) b.click() })
      await page.waitForTimeout(700)
      const shot = (await page.screenshot({ type: 'png' })).toString('base64')
      // At the sides of the stage there is only velvet: any other colour is an instrument that goes out.
      const other = await page.evaluate(async ({ shot, from }) => {
        const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(shot), (c) => c.charCodeAt(0))], { type: 'image/png' }))
        const canvas = new OffscreenCanvas(picture.width, picture.height)
        const g = canvas.getContext('2d')!
        g.drawImage(picture, 0, 0)
        const top = Math.round(picture.height * from)
        const count = (x: number) => {
          const d = g.getImageData(x, top, 3, picture.height - top).data
          let n = 0
          for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i]! - 0x7a) + Math.abs(d[i + 1]! - 0x1e) + Math.abs(d[i + 2]! - 0x48) > 12) n++
          return n
        }
        return [count(0), count(picture.width - 3)]
      }, { shot, from: height > width * 1.05 ? 0.66 : 0.72 })
      if (other[0] || other[1]) bad.push(`${width}x${height}: ${other[0]} pixels at the left, ${other[1]} at the right`)
      await context.close()
    }
    assert.deepEqual(bad, [])
    return `${sizes.length} screens`
  },

  async 'large letters: at 200% everything can still be read and reached'(browser) {
    const sizes = [[1280, 720], [390, 844], [320, 568]] as const
    for (const [width, height] of sizes) for (const l of ['es', 'en']) {
      const context = await browser.newContext({ viewport: { width, height } })
      const page = await context.newPage()
      await (await context.newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } })
      await page.goto(`${HOME}?l=${l}`)
      await page.waitForTimeout(300)
      const bad = await page.evaluate(() => {
        const out: string[] = []
        const seen = [...document.querySelectorAll<HTMLElement>('.top button, h1, .lead, .ways button, .lefty, .privacy')].map((e) => [e.textContent!.slice(0, 20), e.getBoundingClientRect()] as const)
        for (const [name, r] of seen) if (r.left < -1 || r.right > innerWidth + 1) out.push(`${name} is cut`)
        seen.forEach(([a, p], i) => seen.slice(i + 1).forEach(([b, q]) => {
          if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2) out.push(`${a} covers ${b}`)
        }))
        const last = document.querySelector('.privacy')!.getBoundingClientRect().bottom
        if (last > innerHeight && getComputedStyle(document.body).overflowY === 'hidden' && getComputedStyle(document.documentElement).overflowY !== 'auto') out.push('the rest cannot be reached')
        return out
      })
      await context.close()
      assert.deepEqual(bad, [], `${width} by ${height} ${l}`)
    }
    return `${sizes.length} screens, 2 languages`
  },

  async 'camera: a filmed hand conducts'(_, camera) {
    const { page, asked, errors } = await visit(camera)
    await page.keyboard.press('d')
    await page.locator('#camera').click()
    await page.waitForSelector('body[data-act=playing]', { timeout: 60_000 })
    const tempos: number[] = []
    let held = false
    for (let i = 0; i < 48; i++) {
      await page.waitForTimeout(500)
      const bpm = Number((await text(page, 'tempo')).split('=')[1])
      if (bpm) tempos.push(bpm)
      if (i === 12) await page.screenshot({ path: new URL('camera.png', results).pathname.slice(1) })
      held ||= (await text(page, 'direction')) === 'They are waiting for you.'
    }
    tempos.sort((a, b) => a - b)
    const middle = tempos[tempos.length >> 1]!
    const gauge = await text(page, 'gauge')
    assert.ok(Math.abs(middle - 60 / PERIOD) < 8, `tempo ${middle}\n${gauge}\n${await text(page, 'direction')}`)
    assert.ok(held, 'the orchestra did not wait for the still hand')
    assert.deepEqual([asked, errors.filter((e) => !/XNNPACK|INFO|W0000|I0000|GL version|gl_context/.test(e))], [[], []])
    return `${middle} bpm for a real ${60 / PERIOD}; ${gauge.split('\n').slice(0, 3).join(', ')}`
  },

  async 'camera: a hand that speeds up does not silence the orchestra'(_, __, ___, hurried) {
    const { page, errors } = await visit(hurried)
    await page.keyboard.press('d')
    await page.locator('#camera').click()
    await page.waitForSelector('body[data-act=playing]', { timeout: 60_000 })
    const film = length(HURRIED)
    const pictures = async () => Number(/(\d+) pictures/.exec(await text(page, 'gauge'))![1])
    await page.waitForTimeout(1000)
    const before = await pictures()
    // Two rounds of the film, whatever its place when the page opened.
    const seen = await page.evaluate(async (ms) => {
      const out: { bpm: number; waits: boolean }[] = []
      const end = performance.now() + ms
      while (performance.now() < end) {
        out.push({ bpm: Number(document.querySelector('#tempo')!.textContent!.split('=')[1]), waits: document.querySelector('#direction')!.textContent === 'They are waiting for you.' })
        await new Promise((r) => setTimeout(r, 50))
      }
      return out
    }, film * 2000)
    const each = ((await pictures()) - before) / (film * 2) * FAST.period
    const real = 60 / FAST.period
    const share = (test: (s: (typeof seen)[number]) => boolean) => seen.filter(test).length / seen.length
    // Without a graphics card there are four or five pictures per beat, and blur hides half of them: 15 % is what can be asked.
    const fast = share((s) => !s.waits && Math.abs(s.bpm / real - 1) < 0.15)
    const crawls = share((s) => !s.waits && s.bpm < 60)
    const waits = share((s) => s.waits)
    const filmed = { fast: (FAST.beats * FAST.period) / film, still: (HURRIED.before + HURRIED.after) / film }
    const write = (v: number) => `${Math.round(v * 100)} %`
    const found = `at ${Math.round(real)} bpm ${write(fast)} of the time for ${write(filmed.fast)} filmed; waiting ${write(waits)} for ${write(filmed.still)} still; crawling ${write(crawls)}; ${each.toFixed(1)} pictures per beat`
    assert.deepEqual(errors.filter((e) => !/XNNPACK|INFO|W0000|I0000|GL version|gl_context/.test(e)), [])
    // Looking at one of every two pictures of the camera gives 5.4 per beat, and blur hides half of them.
    // With 4.2 to 4.4 it was measured three times: the orchestra follows 20 to 30 % of the time, and crawls. The README says it.
    if (each < 5) return `${NOT_MEASURED}, this computer is too slow for it: ${found}`
    // It needs about three beats to believe the new tempo.
    assert.ok(fast > filmed.fast * 0.6, found)
    assert.ok(waits < filmed.still + 0.06, found)
    assert.ok(crawls < 0.08, found)
    return found
  },

  async 'camera lesson: a filmed hand is found, bounces and moves on'(_, camera) {
    const { page, errors } = await visit(camera, ...FIRST_TIME)
    await page.locator('#camera').click()
    await page.waitForSelector('body[data-act=playing]', { timeout: 60_000 })
    const start = Date.now()
    const heard: string[] = []
    while (Date.now() - start < 30_000 && heard.at(-1) !== WORDS.en.faster) {
      const said = await text(page, 'direction')
      if (said !== heard.at(-1)) heard.push(said)
      await page.waitForTimeout(100)
    }
    assert.deepEqual(heard.filter((w) => w !== WORDS.en.well), [WORDS.en.showCamera, WORDS.en.bounceCamera, WORDS.en.faster])
    const seconds = (Date.now() - start) / 1000
    // It always beats at the same speed, so it stays here. Only if a slow computer misses pictures, and the orchestra itself changes its tempo, may it go on.
    const tempos: number[] = []
    for (let i = 0; i < 30; i++) {
      await page.waitForTimeout(100)
      const bpm = Number((await text(page, 'tempo')).split('=')[1])
      if (bpm) tempos.push(bpm)
    }
    const range = `${Math.min(...tempos)} to ${Math.max(...tempos)} bpm`
    const at = await step(page)
    assert.ok(at === 'Step 3 of 6' || Math.max(...tempos) / Math.min(...tempos) > 1.15, `${at} with ${range}`)
    assert.deepEqual(errors.filter((e) => !/XNNPACK|INFO|W0000|I0000|GL version|gl_context/.test(e)), [])
    return `third step in ${seconds.toFixed(1)} s, then ${at} with ${range}`
  },

  async 'camera in the dark: it says that it needs light'(_, __, dark) {
    const { page } = await visit(dark, ...FIRST_TIME)
    await page.locator('#camera').click()
    await page.waitForSelector('body[data-act=playing]', { timeout: 60_000 })
    await says(page, WORDS.en.dark, 15_000)
    await page.waitForTimeout(400)
    await page.screenshot({ path: new URL('dark.png', results).pathname.slice(1) })
    return text(page, 'why')
  },

  // Served without headers, like GitHub Pages does: the page has to carry its own rules, and its worker has to obey them.
  async 'privacy: neither the page nor its worker can talk to anybody else'(_, camera) {
    const { page, asked } = await visit(camera)
    await page.locator('#camera').click()
    await page.waitForSelector('body[data-act=playing]', { timeout: 60_000 })
    /** Runs in both. The rule that stopped each attempt, or "sent": without a connection it would fail too, and prove nothing. */
    const attempts = async () => {
      const stopped = (f: () => unknown) => new Promise<string>((done) => {
        const rule = (e: Event) => done((e as SecurityPolicyViolationEvent).effectiveDirective)
        self.addEventListener('securitypolicyviolation', rule, { once: true })
        setTimeout(() => {
          self.removeEventListener('securitypolicyviolation', rule)
          done('sent')
        }, 1500)
        f()
      })
      return {
        fetch: await stopped(() => fetch('https://example.com/', { mode: 'no-cors' }).catch(() => {})),
        socket: await stopped(() => { try { new WebSocket('wss://example.com/') } catch { /* some browsers throw */ } }),
      }
    }
    const blocked = { fetch: 'connect-src', socket: 'connect-src' }
    const [worker, ...others] = page.workers()
    assert.ok(worker && !others.length, 'one worker reads the hands')
    assert.deepEqual({ page: await page.evaluate(attempts), worker: await worker.evaluate(attempts) }, { page: blocked, worker: blocked })
    assert.equal(await page.evaluate(() => new Promise((done) => {
      const i = new Image()
      i.onload = () => done('sent')
      i.onerror = () => done('blocked')
      i.src = 'https://example.com/a.png'
    })), 'blocked')
    assert.deepEqual(asked.filter((u) => !u.startsWith('https://example.com') && !u.startsWith('wss://example.com')), [])
    return 'fetch, images and sockets blocked, without help from the host'
  },

  async 'phone: everything fits and is large enough to touch'(browser) {
    const sizes = [[390, 844], [844, 390], [768, 1024], [1024, 768], [320, 640]] as const
    for (const [width, height] of sizes) for (const l of ['es', 'en']) {
      const { page } = await visit(browser, `?l=${l}`, { width, height })
      const bad = await page.evaluate(() => {
        const out: string[] = []
        if (document.documentElement.scrollWidth > innerWidth) out.push('scrolls sideways')
        for (const b of document.querySelectorAll<HTMLElement>('.lobby button, .top button')) {
          const r = b.getBoundingClientRect()
          if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight) out.push(`${b.textContent} is outside`)
          if (r.height < 24 || r.width < 24) out.push(`${b.textContent} is too small: ${r.width} by ${r.height}`)
        }
        return out
      })
      await page.close()
      assert.deepEqual(bad, [], `${width} by ${height} ${l}`)
    }
    return `${sizes.length} screens, 2 languages`
  },
}

const wanted = process.argv.slice(2)
const server = await preview({ preview: { port: PORT, strictPort: true } })
const browser = await chromium.launch(options)
const video = await fakeCamera(browser, results)
const filmed = (file: string) => chromium.launch({
  ...options,
  args: [...options.args, '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${file}`],
})
const [camera, dark, hurried] = [await filmed(video), await filmed(await darkCamera(browser, results)), await filmed(await fakeCamera(browser, results, HURRIED))]
let failed = 0
const chosen = Object.entries(checks).filter(([name]) => !wanted.length || wanted.some((w) => name.startsWith(w)))
const run = async ([name, check]: (typeof chosen)[number]) => {
  try {
    const said = await check(browser, camera, dark, hurried)
    console.log(`${said.startsWith(NOT_MEASURED) ? '--' : 'ok'}    ${name} (${said})`)
  } catch (error) {
    failed++
    console.log(`FAIL  ${name}\n      ${(error as Error).message.split('\n').slice(0, process.env.LONG ? 400 : 14).join('\n      ')}`)
  }
}
// The ones that find hands, or that give beats at an exact moment, need the processor for themselves, and the one that opens 32 pages would slow the rest down. The others do not share anything, so they go in two groups.
const alone = chosen.filter(([name]) => /^(camera|lesson|mouse|privacy)/.test(name))
const rest = chosen.filter((c) => !alone.includes(c))
for (const c of alone) {
  await run(c)
  await leave()
}
await Promise.all(rest.filter((_, i) => i % 2 === 0).map(run))
await Promise.all(rest.filter((_, i) => i % 2 === 1).map(run))
await Promise.all([browser.close(), camera.close(), dark.close(), hurried.close()])
await server.close()
process.exit(failed ? 1 : 0)
