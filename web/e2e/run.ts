/**
 * The built page in a real browser: every way of conducting, every way out,
 * and the promise that nothing leaves the device. `npm run e2e`, after `npm run build`.
 *
 * The graphics card stays off, so the figures are those of a computer without one. GPU=1 turns it on.
 */
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { chromium, type Browser, type Page } from 'playwright-core'
import { preview } from 'vite'
import { PERIOD, fakeCamera } from './fake-camera.ts'

const PORT = 5190
const HOME = `http://localhost:${PORT}/`
const results = new URL('./out/', import.meta.url)
const options = { executablePath: process.env.CHROMIUM || undefined, args: ['--autoplay-policy=no-user-gesture-required', ...(process.env.GPU ? [] : ['--disable-gpu'])] }
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const text = (page: Page, id: string) => page.locator(`#${id}`).innerText()

/** Beats time with the mouse, over and over the same place, for as many beats. */
const conduct = (page: Page, beats: number, at = { x: 800, y: 420 }) => page.evaluate(async ({ beats, at }) => {
  const start = performance.now()
  for (;;) {
    const beat = (performance.now() - start) / 560
    if (beat > beats) return
    const [clientX, clientY] = [at.x, at.y - 130 * Math.abs(Math.sin(beat * Math.PI))]
    ;(document.elementFromPoint(clientX, clientY) ?? document.body).dispatchEvent(new PointerEvent('pointermove', { clientX, clientY, bubbles: true }))
    await new Promise(requestAnimationFrame)
  }
}, { beats, at })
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

async function visit(browser: Browser, query = '?l=en', size = { width: 1280, height: 720 }, permissions = ['camera']): Promise<Visit> {
  const context = await browser.newContext({ viewport: size, permissions })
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

const checks: Record<string, (browser: Browser, camera: Browser) => Promise<string>> = {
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
    await conduct(page, 12)
    const beat = async () => Number((await text(page, 'gauge')).match(/beat ([\d.]+)/)![1])
    const from = await beat()
    const brass = page.getByRole('button', { name: 'Brass' })
    const box = (await brass.boundingBox())!
    // Down to the section, a click, a second there, and back.
    await page.mouse.move(800, 420)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 })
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

  async 'privacy: neither the page nor its worker can talk to anybody else'(browser) {
    const { page, asked } = await visit(browser)
    const answers = await page.evaluate(async () => {
      const attempt = (f: () => Promise<unknown>) => f().then(() => 'sent', () => 'blocked')
      const worker = document.querySelector<HTMLScriptElement>('script[type=module]')!
      const source = await (await fetch(worker.src)).text()
      const file = source.match(/assets\/(hands\.worker-[\w-]+\.js)/)?.[1] ?? source.match(/hands\.worker-[\w-]+\.js/)![0]
      const headers = (await fetch(new URL(`assets/${file.replace('assets/', '')}`, location.href))).headers
      return {
        fetch: await attempt(() => fetch('https://example.com/', { mode: 'no-cors' })),
        image: await new Promise((done) => {
          const i = new Image()
          i.onload = () => done('sent')
          i.onerror = () => done('blocked')
          i.src = 'https://example.com/a.png'
        }),
        socket: await attempt(async () => new Promise((yes, no) => { const s = new WebSocket('wss://example.com/'); s.onopen = yes; s.onerror = no })),
        worker: headers.get('content-security-policy')?.includes("connect-src 'self'"),
      }
    })
    assert.deepEqual(answers, { fetch: 'blocked', image: 'blocked', socket: 'blocked', worker: true })
    assert.deepEqual(asked.filter((u) => !u.startsWith('https://example.com') && !u.startsWith('wss://example.com')), [])
    return 'fetch, images and sockets blocked'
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
const camera = await chromium.launch({
  ...options,
  args: [...options.args, '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${video}`],
})
let failed = 0
const chosen = Object.entries(checks).filter(([name]) => !wanted.length || wanted.some((w) => name.startsWith(w)))
const run = async ([name, check]: (typeof chosen)[number]) => {
  try {
    console.log(`ok    ${name} (${await check(browser, camera)})`)
  } catch (error) {
    failed++
    console.log(`FAIL  ${name}\n      ${(error as Error).message.split('\n').slice(0, 14).join('\n      ')}`)
  }
}
// The one that finds hands needs the processor for itself. The others do not share anything, so they go in two groups.
const alone = chosen.filter(([name]) => name.startsWith('camera'))
const rest = chosen.filter((c) => !alone.includes(c))
for (const c of alone) await run(c)
await Promise.all(rest.filter((_, i) => i % 2 === 0).map(run))
await Promise.all(rest.filter((_, i) => i % 2 === 1).map(run))
await Promise.all([browser.close(), camera.close()])
await server.close()
process.exit(failed ? 1 : 0)
