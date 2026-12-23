/**
 * Puts the hand detector next to the page, so that nothing is asked from
 * another server while somebody plays. Run by `npm run dev` and `npm run build`.
 */
import { createHash } from 'node:crypto'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'

const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
const SHA256 = 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1'
const HERE = new URL('../public/vision/', import.meta.url)
const RUNTIME = new URL('../node_modules/@mediapipe/tasks-vision/wasm/', import.meta.url)

const fingerprint = (data: Uint8Array) => createHash('sha256').update(data).digest('hex')

await mkdir(HERE, { recursive: true })
for (const file of ['vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm']) await copyFile(new URL(file, RUNTIME), new URL(file, HERE))

const target = new URL('hand_landmarker.task', HERE)
const saved = await readFile(target).catch(() => null)
if (!saved || fingerprint(saved) !== SHA256) {
  const answer = await fetch(MODEL)
  if (!answer.ok) throw new Error(`The model server answered ${answer.status}`)
  const data = new Uint8Array(await answer.arrayBuffer())
  if (fingerprint(data) !== SHA256) throw new Error('The model is not the one this page was tested with')
  await writeFile(target, data)
}
