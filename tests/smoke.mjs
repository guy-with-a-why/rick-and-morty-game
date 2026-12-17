import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { preview } from 'vite'
import { launch, startup } from './chrome.mjs'
import { read, settled } from './telemetry.mjs'

// Fast enough for SwiftShader: load, enter and settle without walking.
// Pass another build folder, such as `engine/dist/webgl2`, to smoke test it.
const outDir = process.argv[2] || 'dist'
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
let browser
try {
  browser = await launch()
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } })
  const errors = []
  const warnings = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    // Bevy logs every level through `console.log`, styled and tagged with the level.
    if (message.type() === 'error' || /^%cERROR/.test(message.text())) errors.push(message.text())
    if (message.type() === 'warning' && message.text().startsWith('THREE.')) warnings.push(message.text())
  })
  await page.goto(server.resolvedUrls.local[0] + '?season=christmas&seed=42')
  await page.getByRole('button', { name: 'Enter garage' }).click(startup)
  await settled(page, startup)
  const { build, backend, frame } = await read(page)
  await mkdir('test-results', { recursive: true })
  await page.screenshot({ path: 'test-results/smoke.png' })
  for (const warning of warnings) console.warn('warning:', warning)
  assert.deepEqual(errors, [], 'Errors while loading and entering the game')
  console.log(`smoke: ${build} on ${backend} loaded, entered and settled after ${frame.count} frames with no errors`)
} finally {
  await browser?.close()
  await server.close()
}
