/** The picture that links show: the whole orchestra awake, under the title. `node e2e/share.ts`, after a build. */
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const path = (file: string) => new URL(file, import.meta.url).pathname.slice(process.platform === 'win32' ? 1 : 0)
const PORT = Number(process.env.PORT ?? 5192)
const server = await preview({ preview: { port: PORT, strictPort: true } })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--autoplay-policy=no-user-gesture-required', '--disable-gpu'] })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
// Somebody who already had the lesson: only the orchestra.
await page.addInitScript(() => localStorage.setItem('lesson', 'done'))
await page.goto(`http://localhost:${PORT}/?l=en`)
await page.locator('#pointer').click()
await page.waitForSelector('body[data-act=playing]')
await page.evaluate(async () => {
  for (const b of document.querySelectorAll<HTMLElement>('#stage button[aria-pressed=false]')) b.click()
  // Three strokes that grow, and the picture is taken while the last one goes up.
  const start = performance.now()
  for (;;) {
    const beat = (performance.now() - start) / 520
    if (beat > 11.62) break
    dispatchEvent(new PointerEvent('pointermove', { clientX: 790 + 26 * Math.sin(beat * Math.PI), clientY: 352 - (150 + beat * 4) * Math.abs(Math.sin(beat * Math.PI)) }))
    await new Promise(requestAnimationFrame)
  }
  const title = document.querySelector('h1')!
  document.body.append(title)
  for (const s of ['.playing', '.top']) document.querySelector(s)!.remove()
  Object.assign(title.style, { position: 'fixed', left: '43px', top: '26px', font: '700 66px/1 "Old Standard TT"', letterSpacing: '-.02em' })
})
await page.screenshot({ path: path('../public/share.png') })
await browser.close()
await server.close()
process.exit(0)
