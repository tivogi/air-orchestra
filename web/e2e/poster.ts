/** The poster of the README: a performance that breathes, waits twice and calls the sections by hand. `node e2e/poster.ts`, after a build. */
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const PORT = Number(process.env.PORT ?? 5193)
const server = await preview({ preview: { port: PORT, strictPort: true } })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--autoplay-policy=no-user-gesture-required', '--disable-gpu'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
await page.addInitScript(() => localStorage.setItem('lesson', 'done'))
await page.goto(`http://localhost:${PORT}/?l=en`)
await page.locator('#pointer').click()
await page.waitForSelector('body[data-act=playing]')
await page.evaluate(async () => {
  const key = (k: string) => dispatchEvent(new KeyboardEvent('keydown', { key: k, cancelable: true }))
  const call = (name: string) => [...document.querySelectorAll<HTMLElement>('#stage button')].find((b) => b.textContent === name && b.ariaPressed === 'false')?.click()
  for (let beat = 0; document.body.dataset.act === 'playing'; beat++) {
    key(' ')
    // Softer in the second phrase, and louder and louder to the end.
    if (beat === 18 || beat === 34 || beat === 36) key('ArrowDown')
    if (beat === 66 || beat === 100 || beat === 128 || beat === 150) key('ArrowUp')
    if (beat === 28) call('Flutes')
    if (beat === 44) call('Violins')
    if (beat === 76) call('Drums')
    if (beat === 92) call('Trumpets')
    const phrase = 395 + 75 * Math.cos((beat / 16) * 2 * Math.PI)
    const waits = beat === 60 ? 1900 : beat === 124 ? 2600 : 0
    await new Promise((r) => setTimeout(r, phrase + waits + (beat > 178 ? (beat - 178) * 26 : 0)))
  }
})
await page.waitForFunction(() => (document.querySelector('#poster') as HTMLImageElement).naturalWidth > 0)
const picture = await page.evaluate(async () => {
  const image = document.querySelector('#poster') as HTMLImageElement
  const canvas = Object.assign(document.createElement('canvas'), { width: 1080, height: 1350 })
  const g = canvas.getContext('2d')!
  g.imageSmoothingQuality = 'high'
  g.drawImage(image, 0, 0, 1080, 1350)
  return canvas.toDataURL('image/png').split(',')[1]!
})
await writeFile(new URL('../../docs/img/poster.png', import.meta.url), Buffer.from(picture, 'base64'))
await browser.close()
await server.close()
process.exit(0)
