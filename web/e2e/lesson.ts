/**
 * Pictures of the first lesson, step by step, to look at them. After a build:
 * PORT=5361 node e2e/lesson.ts 1440x900,390x844 es mouse|keys [calm]
 */
import { mkdir } from 'node:fs/promises'
import { chromium, type Page } from 'playwright-core'
import { preview } from 'vite'

const PORT = Number(process.env.PORT ?? 5193)
const [, , sizes = '1440x900,390x844', l = 'es', by = 'mouse', calm = ''] = process.argv
const folder = new URL('./out/', import.meta.url)
await mkdir(folder, { recursive: true })
const server = await preview({ preview: { port: PORT, strictPort: true } })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--autoplay-policy=no-user-gesture-required', '--disable-gpu'] })
/** Bounces a hand for some seconds, or keeps it still. */
const bounce = (page: Page, seconds: number, period: number, size: number) => page.evaluate(async ([seconds, period, size]) => {
  const start = performance.now()
  const [x, y] = [innerWidth * 0.72, innerHeight * 0.5]
  for (;;) {
    const time = (performance.now() - start) / 1000
    if (time > seconds!) return
    const clientY = y - innerHeight * size! * Math.abs(Math.sin((time / period!) * Math.PI))
    dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY, bubbles: true }))
    await new Promise(requestAnimationFrame)
  }
}, [seconds, period, size])
const tap = (page: Page, times: number, ms: number) => page.evaluate(async ([times, ms]) => {
  for (let i = 0; i < times!; i++) {
    dispatchEvent(new KeyboardEvent('keydown', { key: ' ', cancelable: true }))
    await new Promise((r) => setTimeout(r, ms))
  }
}, [times, ms])
for (const s of sizes.split(',')) {
  const [width = 1440, height = 900] = s.split('x').map(Number)
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: calm ? 'reduce' : 'no-preference' })
  page.on('pageerror', (e) => console.log(s, e.message))
  const shot = async (name: string) => {
    await page.screenshot({ path: new URL(`lesson-${s}-${by}${calm}-${name}.png`, folder).pathname.slice(process.platform === 'win32' ? 1 : 0) })
    console.log(s, name, JSON.stringify(await page.evaluate(() => [document.querySelector('#direction')!.textContent, document.querySelector('#why')!.textContent, document.querySelector('#notes')!.getAttribute('aria-label')])))
  }
  await page.goto(`http://localhost:${PORT}/?l=${l}`)
  await page.waitForTimeout(700)
  await shot('0-lobby')
  if (by === 'keys') await page.locator('#pointer').press('Enter')
  else await page.locator('#pointer').click()
  await page.waitForSelector('body[data-act=playing]')
  await page.waitForTimeout(1200)
  await shot('1-first')
  if (by === 'keys') {
    await tap(page, 3, 600); await shot('2-bounce')
    await tap(page, 4, 600); await page.waitForTimeout(300)
    await tap(page, 2, 600); await shot('3-faster')
    await tap(page, 6, 400); await shot('4-bigger')
    await page.keyboard.press('ArrowUp'); await tap(page, 3, 500); await shot('5-still')
    await page.waitForTimeout(3600); await shot('6-close')
    await page.keyboard.press('c'); await page.waitForTimeout(1300); await shot('7-ready')
  } else {
    await bounce(page, 0.9, 0.7, 0.1)
    await page.waitForTimeout(900); await shot('2-bounce')
    await bounce(page, 1.6, 0.7, 0.14); await shot('2-bouncing')
    await bounce(page, 3.3, 0.7, 0.14); await shot('3-faster')
    await bounce(page, 2.6, 0.48, 0.14); await shot('4-bigger')
    await bounce(page, 2.6, 0.52, 0.3); await shot('5-still')
    await page.waitForTimeout(1500); await shot('5-well')
    await page.waitForTimeout(900); await shot('6-ready')
    await bounce(page, 6, 0.55, 0.2); await shot('7-playing')
    await page.waitForTimeout(4200); await shot('8-stopped')
  }
  await page.close()
}
await browser.close()
await server.close()
process.exit(0)
