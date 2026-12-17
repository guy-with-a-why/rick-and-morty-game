import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { preview } from 'vite'
import { launch, startup } from '../../tests/chrome.mjs'
import { countDraws } from '../../tests/gpu-count.mjs'
import { field, read, settled } from '../../tests/telemetry.mjs'

// Usage: node engine/spike/check.mjs [build folder]
// Walks the spike to portal A, looks through it, crosses to the lab and back, and counts draws on the way.
const outDir = process.argv[2] || 'engine/spike/dist/webgl2'
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
let browser
try {
  browser = await launch()
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error' || /^%cERROR/.test(message.text())) errors.push(message.text())
  })
  await page.addInitScript(countDraws)
  await page.goto(server.resolvedUrls.local[0])
  await page.getByRole('button', { name: 'Enter garage' }).click(startup)
  await settled(page, startup)
  await mkdir('test-results/spike', { recursive: true })
  const shot = (name) => page.screenshot({ path: `test-results/spike/${name}.png` })
  const draws = () =>
    page.evaluate(async () => {
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
      window.resetStats()
      await new Promise(requestAnimationFrame)
      return window.resetStats()
    })
  const face = (yaw, pitch = -0.05) =>
    page.evaluate(
      ([yaw, pitch]) => {
        const [y, p] = window.telemetry.look
        window.dispatchEvent(new MouseEvent('mousemove', { movementX: Math.round((y - yaw) * 500), movementY: Math.round((p - pitch) * 500) }))
      },
      [yaw, pitch],
    )
  // Holds W until the axis passes the goal, or the room changes.
  const walk = (axis, goal) =>
    page.evaluate(
      async ([axis, goal]) => {
        const room = window.telemetry.room
        const sign = Math.sign(goal - window.telemetry.position[axis])
        const start = performance.now()
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
        while ((goal - window.telemetry.position[axis]) * sign > 0 && window.telemetry.room === room) {
          if (performance.now() - start > 20000) throw new Error('Blocked at ' + window.telemetry.position)
          await new Promise(requestAnimationFrame)
        }
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }))
      },
      [axis, goal],
    )
  const start = await read(page)
  assert.equal(start.grounded, true)
  console.log('spawn', start.position, start.look)
  await shot('spawn')
  const away = await draws()
  await face(Math.PI)
  await walk(2, 0.84)
  await face(-Math.PI / 2)
  await walk(0, 1.4)
  await page.waitForTimeout(500)
  await shot('portal')
  const toward = await draws()
  console.log('draws facing away from portal A', away, 'and facing it', toward)
  assert.ok(toward.calls > away.calls, 'The portal camera renders while portal A is on screen')
  await walk(0, 4)
  await field(page, 'room', 'lab')
  await field(page, 'portal.trips', 1)
  await page.waitForTimeout(500)
  await shot('lab')
  const lab = await read(page)
  console.log('crossed into the lab at', lab.position, 'looking', lab.look)
  await face(lab.look[0] + Math.PI)
  await walk(2, -60)
  await field(page, 'room', 'garage')
  await field(page, 'portal.trips', 2)
  await page.waitForTimeout(500)
  await shot('back')
  const back = await read(page)
  console.log('crossed back to the garage at', back.position)
  assert.ok(back.position[0] < 3.2 && back.position[1] > -1, 'Back in front of portal A')
  assert.deepEqual(errors, [])
  console.log('spike: rendered, walked, looked through portal A and crossed both ways with no errors')
} finally {
  await browser?.close()
  await server.close()
}
