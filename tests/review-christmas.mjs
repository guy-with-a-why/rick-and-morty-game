import { mkdir } from 'node:fs/promises'
import { preview } from 'vite'
import { launch, startup } from './chrome.mjs'

// Screenshots of each Christmas decoration for review. `?at=` places the camera.
const look = (from, to) => {
  const [dx, dy, dz] = to.map((v, i) => v - from[i] - (i === 1 ? 1.65 : 0))
  return [from[0], 0, from[2], Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))].map(n => +n.toFixed(3)).join(',')
}
const views = {
  tree: look([13.1, 0, -12.4], [15.8, 1.1, -14.65]),
  present: look([14.9, 0, -13.25], [15.62, 0.25, -13.98]),
  house: look([10.5, 0, 9.5], [11, 3.4, -1.5]),
  garage: look([0, 0, 9.5], [0, 2.4, 4]),
  wing: look([22.4, 0, 11], [22.4, 4.4, -1]),
  window: look([5.2, 0, -6.2], [3.4, 1.6, -7.38]),
  wagon: look([2.6, 0, 16.2], [8.6, 0.6, 18.4]),
  cruiser: look([5.4, 0, 9.8], [11, 0, 6.6]),
}
// `VIEWS=tree,wagon` takes only those views.
const only = process.env.VIEWS?.split(',')
const width = Number(process.env.WIDTH || 1280), height = Number(process.env.HEIGHT || 720)
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
let browser
try {
  browser = await launch()
  await mkdir('test-results', { recursive: true })
  for (const [name, at] of Object.entries(views).filter(([name]) => !only || only.includes(name))) {
    const page = await browser.newPage({ viewport: { width, height } })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(server.resolvedUrls.local[0] + `?seed=42&telemetry&season=${process.env.SEASON || 'christmas'}&at=${at}`)
    await page.getByRole('button', { name: 'Enter garage' }).click(startup)
    await page.waitForFunction(() => document.querySelector('pre').textContent.includes('/ ground'), undefined, startup)
    if (name === 'present') {
      await page.keyboard.press('e')
      await page.waitForTimeout(900)
    } else await page.waitForTimeout(1200)
    await page.screenshot({ path: `test-results/christmas-${name}.png` })
    console.log(name, at, errors.length ? errors : 'ok')
    await page.close()
  }
} finally {
  await browser?.close()
  await server.close()
}
