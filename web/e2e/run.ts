/**
 * The built page in a real browser: every way of conducting, and the promise
 * that nothing leaves the device. `npm run e2e`, after `npm run build`.
 */
import { strict as assert } from 'node:assert'
import { chromium, type Browser, type Page } from 'playwright-core'
import { preview } from 'vite'
import { PERIOD, fakeCamera } from './fake-camera.ts'

const PORT = 5190
const HOME = `http://localhost:${PORT}/`
const results = new URL('./out/', import.meta.url)
const options = { executablePath: process.env.CHROMIUM || undefined, args: ['--autoplay-policy=no-user-gesture-required'] }
const text = (page: Page, id: string) => page.locator(`#${id}`).innerText()
const awake = (page: Page) => page.locator('#stage button[aria-pressed=true]').count()

interface Visit { page: Page; asked: string[]; errors: string[] }

async function visit(browser: Browser, query = '?l=en', size = { width: 1280, height: 720 }): Promise<Visit> {
  const context = await browser.newContext({ viewport: size, permissions: ['camera'] })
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
    await page.evaluate(async () => {
      const start = performance.now()
      for (;;) {
        const beat = (performance.now() - start) / 560
        if (beat > 20) return
        const y = 420 - 130 * Math.abs(Math.sin(beat * Math.PI))
        dispatchEvent(new PointerEvent('pointermove', { clientX: 800, clientY: y }))
        await new Promise(requestAnimationFrame)
      }
    })
    const tempo = await text(page, 'tempo')
    await page.waitForTimeout(900)
    const said = await text(page, 'direction')
    const bpm = Number(tempo.split('=')[1])
    assert.ok(Math.abs(bpm - 60_000 / 560) < 8, tempo)
    assert.equal(said, 'They are waiting for you.')
    assert.deepEqual([asked, errors], [[], []])
    return tempo.replace(/[^\w= ]+/g, '').trim()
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
        for (const b of document.querySelectorAll<HTMLElement>('.lobby button, .languages button')) {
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
// They do not share anything, so they run at the same time.
await Promise.all(Object.entries(checks).filter(([name]) => !wanted.length || wanted.some((w) => name.startsWith(w))).map(async ([name, check]) => {
  try {
    console.log(`ok    ${name} (${await check(browser, camera)})`)
  } catch (error) {
    failed++
    console.log(`FAIL  ${name}\n      ${(error as Error).message.split('\n').slice(0, 14).join('\n      ')}`)
  }
}))
await Promise.all([browser.close(), camera.close()])
await server.close()
process.exit(failed ? 1 : 0)
