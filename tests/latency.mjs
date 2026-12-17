import { mkdir, writeFile } from 'node:fs/promises'
import { preview } from 'vite'
import { launch, startup } from './chrome.mjs'
import { read, settled } from './telemetry.mjs'

// Input latency: from a mouse move to the end of the first frame whose telemetry shows the new look.
// Compositing and the display add the same delay to every build, so they are left out.
// Usage: node tests/latency.mjs [build folder]. Run it on a GPU, because SwiftShader frames take seconds.
const outDir = process.argv[2] || 'dist'
const trials = Number(process.env.TRIALS || 120)
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
let browser
try {
  browser = await launch()
  const page = await browser.newPage({ viewport: { width: Number(process.env.WIDTH || 1920), height: Number(process.env.HEIGHT || 1080) } })
  await page.goto(server.resolvedUrls.local[0] + '?season=off&seed=42' + (process.env.QUERY ?? ''))
  await page.getByRole('button', { name: 'Enter garage' }).click(startup)
  await settled(page, startup)
  const samples = await page.evaluate(async (trials) => {
    const frame = () => new Promise(requestAnimationFrame)
    // Runs after every animation frame callback in the frame, including the game's.
    const afterFrame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
    const samples = []
    for (let i = 0; i < trials; i++) {
      await frame()
      // Land the move at a random point between frames, as a real mouse would.
      await new Promise((resolve) => setTimeout(resolve, Math.random() * 16))
      const before = window.telemetry.look[0]
      const start = performance.now()
      window.dispatchEvent(new MouseEvent('mousemove', { movementX: i % 2 ? -8 : 8 }))
      while (window.telemetry.look[0] === before) {
        await afterFrame()
        if (performance.now() - start > 2000) throw new Error('The look never changed')
      }
      samples.push(performance.now() - start)
    }
    return samples
  }, trials)
  const sorted = [...samples].sort((a, b) => a - b)
  const at = (p) => +sorted[Math.ceil(sorted.length * p) - 1].toFixed(1)
  const { build, backend } = await read(page)
  const result = { build, backend, outDir, trials, medianMs: at(0.5), p95Ms: at(0.95), maxMs: at(1) }
  await mkdir('test-results', { recursive: true })
  await writeFile(`test-results/latency-${build}-${backend}.json`, JSON.stringify(result, null, 2) + '\n')
  console.log(result)
} finally {
  await browser?.close()
  await server.close()
}
