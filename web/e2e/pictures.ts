/** Pictures of every state on every kind of screen, to look at them. `node e2e/pictures.ts`, after a build. */
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const PORT = Number(process.env.PORT ?? 5191)
const folder = new URL('./out/', import.meta.url)
await mkdir(folder, { recursive: true })
const file = (name: string) => new URL(`${name}.png`, folder).pathname.slice(process.platform === 'win32' ? 1 : 0)
const sizes: [string, number, number, string][] = [
  ['phone', 390, 844, 'es'], ['turned', 844, 390, 'en'], ['tablet', 768, 1024, 'es'], ['laptop', 1280, 720, 'en'], ['small', 320, 640, 'es'],
]
const server = await preview({ preview: { port: PORT, strictPort: true } })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--autoplay-policy=no-user-gesture-required', '--disable-gpu'] })
await Promise.all(sizes.map(async ([name, width, height, l]) => {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: name !== 'laptop', isMobile: name !== 'laptop' })
  const page = await context.newPage()
  await page.addInitScript(() => localStorage.setItem('lesson', 'done'))
  await page.goto(`http://localhost:${PORT}/?l=${l}`)
  await page.waitForTimeout(700)
  await page.screenshot({ path: file(`${name}-1`) })
  await page.locator('#pointer').click()
  await page.waitForSelector('body[data-act=playing]')
  await page.waitForTimeout(500)
  await page.screenshot({ path: file(`${name}-2`) })
  const tap = (times: number, ms: number) => page.evaluate(async ([times, ms]) => {
    for (let i = 0; i < times!; i++) {
      dispatchEvent(new KeyboardEvent('keydown', { key: ' ', cancelable: true }))
      await new Promise((r) => setTimeout(r, ms))
    }
  }, [times, ms])
  await tap(50, 260)
  await page.screenshot({ path: file(`${name}-3`) })
  await tap(160, 220)
  await page.waitForSelector('body[data-act=ending]', { timeout: 20_000 })
  await page.waitForTimeout(600)
  await page.screenshot({ path: file(`${name}-4`) })
}))
await browser.close()
await server.close()
process.exit(0)
