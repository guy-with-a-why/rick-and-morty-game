import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { preview } from 'vite'
import { launch, startup } from './chrome.mjs'

// Fast enough for SwiftShader: load, enter and settle without walking.
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
let browser
try {
  browser = await launch()
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } })
  const errors = []
  const warnings = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
    if (message.type() === 'warning' && message.text().startsWith('THREE.')) warnings.push(message.text())
  })
  await page.goto(server.resolvedUrls.local[0] + '?season=christmas&seed=42&telemetry')
  await page.getByRole('button', { name: 'Enter garage' }).click(startup)
  await page.waitForFunction(() => document.querySelector('pre').textContent.includes('/ ground'), undefined, startup)
  await mkdir('test-results', { recursive: true })
  await page.screenshot({ path: 'test-results/smoke.png' })
  for (const warning of warnings) console.warn('warning:', warning)
  assert.deepEqual(errors, [], 'Errors while loading and entering the game')
  console.log('smoke: loaded, entered and grounded at Christmas with no errors')
} finally {
  await browser?.close()
  await server.close()
}
