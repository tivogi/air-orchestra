import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import manifest from './package.json' with { type: 'json' }

/**
 * What the page is allowed to do. The camera's pictures cannot leave because
 * there is no address, other than the page's own files, that it may talk to.
 */
export const POLICY = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "worker-src 'self' blob:",
  "connect-src 'self'",
  "style-src 'self'",
  "img-src 'self' blob:",
  "font-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')
const HEADERS = {
  'Content-Security-Policy': `${POLICY}; frame-ancestors 'none'`,
  'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
}

/**
 * Written twice on purpose. The tag in the page is enough, also for its worker (see `input/camera.ts`), and is
 * all there is on GitHub Pages. `_headers` adds the rest on Cloudflare Pages and Netlify.
 * The checks serve the page without headers, so what they prove does not depend on the host.
 */
const policy = (): Plugin => ({
  name: 'policy',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY }, injectTo: 'head-prepend' }],
  generateBundle() {
    const source = `/*\n${Object.entries(HEADERS).map(([k, v]) => `  ${k}: ${v}`).join('\n')}\n\n/samples/*\n  Cache-Control: public, max-age=604800\n`
    this.emitFile({ type: 'asset', fileName: '_headers', source })
  },
})

/** Link previews need a full address, known only when it is published: SITE=https://… npm run build */
const preview = (): Plugin => ({
  name: 'preview',
  configResolved(config) {
    if (config.command === 'build' && !process.env.SITE) config.logger.warn('SITE is not set: links shared from this build will have no picture.')
  },
  transformIndexHtml: (html) => html.replaceAll('%SITE%', process.env.SITE ?? '.'),
})

/** The licence of each library and typeface travels with the page, as they ask. */
const licences = (): Plugin => ({
  name: 'licences',
  apply: 'build',
  generateBundle() {
    const files = [...Object.keys(manifest.dependencies).map((name) => new URL(`./node_modules/${name}/LICENSE`, import.meta.url)), new URL('./fonts-license.txt', import.meta.url)]
    this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: files.map((f) => readFileSync(f, 'utf8').trim()).join(`\n\n${'-'.repeat(80)}\n\n`) })
  },
})

export default defineConfig({
  base: './',
  build: { target: 'es2023', assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  worker: { format: 'es' },
  plugins: [policy(), preview(), licences()],
})
