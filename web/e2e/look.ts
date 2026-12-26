/**
 * Pictures of the page while it changes, to look at them, against a server that is already running:
 * node e2e/look.ts http://localhost:5195 1440x900,390x844@200 lobby,start,play,dialog,end es
 * "@200" doubles the letters, as somebody with poor sight would.
 */
import { chromium, type Page } from 'playwright-core'

const [, , site = 'http://localhost:5195', sizes = '1440x900', parts = 'lobby,play', l = 'es'] = process.argv
const wanted = parts.split(',')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--autoplay-policy=no-user-gesture-required', '--disable-gpu'] })
const tap = (page: Page, times: number, ms: number) => page.evaluate(async ([times, ms]) => {
  for (let i = 0; i < times!; i++) {
    dispatchEvent(new KeyboardEvent('keydown', { key: ' ', cancelable: true }))
    await new Promise((r) => setTimeout(r, ms))
  }
}, [times, ms])
await Promise.all(sizes.split(',').map(async (s) => {
  const [size = '', zoom] = s.split('@')
  const [width = 1440, height = 900] = size.split('x').map(Number)
  const phone = Math.min(width, height) < 700
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: phone, isMobile: phone })
  if (zoom) await (await page.context().newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: (16 * Number(zoom)) / 100, fixed: 26 } })
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(s, m.text()))
  page.on('pageerror', (e) => console.log(s, e.message))
  const shot = (part: string) => page.screenshot({ path: `e2e/out/${s.replace('@', '-at-')}-${part}.png` })
  await page.addInitScript(() => localStorage.setItem('lesson', 'done'))
  await page.goto(`${site}/?l=${l}`)
  await page.waitForTimeout(900)
  if (wanted.includes('lobby')) await shot('lobby')
  if (wanted.includes('dialog')) {
    await page.locator('#open').click()
    await page.waitForTimeout(250)
    await shot('dialog')
    await page.keyboard.press('Escape')
  }
  if (wanted.some((w) => ['start', 'play', 'end'].includes(w))) {
    await page.locator('#pointer').click()
    await page.waitForSelector('body[data-act=playing]')
    await page.waitForTimeout(500)
    if (wanted.includes('start')) await shot('start')
    await tap(page, 6, 420)
    for (const b of await page.locator('#stage button[aria-pressed=false]').all().then((all) => all.slice(0, 2))) await b.evaluate((e) => (e as HTMLElement).click())
    await tap(page, 14, 420)
    await shot('play')
    if (wanted.includes('end')) {
      await page.waitForTimeout(1300)
      await tap(page, 190, 190)
      await page.waitForSelector('body[data-act=ending]', { timeout: 25_000 })
      await page.waitForTimeout(900)
      await shot('end')
      const data = await page.evaluate(async () => {
        const blob = await (await fetch((document.querySelector('#poster') as HTMLImageElement).src)).arrayBuffer()
        return btoa(new Uint8Array(blob).reduce((t, b) => t + String.fromCharCode(b), ''))
      })
      const { writeFile } = await import('node:fs/promises')
      await writeFile(`e2e/out/${s}-poster.png`, Buffer.from(data, 'base64'))
    }
  }
}))
await browser.close()
