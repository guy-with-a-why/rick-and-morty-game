import { launch, startup } from './chrome.mjs'
import { preview } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import os from 'node:os'
import { power } from './power.mjs'
import { countDraws } from './gpu-count.mjs'
import { timeGpuPasses } from './gpu-time.mjs'
import { field, settled } from './telemetry.mjs'

// A short, repeatable rendering sample, separate from the traversal tests.
// Run a built copy with the same viewport and seed for each comparison.
const outDir = process.argv[2] || 'dist'
const width = Number(process.env.WIDTH || 1920),
  height = Number(process.env.HEIGHT || 1080)
// A frame's cost runs from the start of its animation frame callbacks until the GPU finishes them.
// Unlike the interval between frames, it doesn't round up to the next vsync.
// Each view warms up for `WARM_MS` before sampling, so shaders and uploads settle first.
const frames = Number(process.env.FRAMES || 240)
const warm = Number(process.env.WARM_MS ?? 1000)
// ROUTE=spawn samples only the three views from the spawn point.
const route = process.env.ROUTE || 'full'
const season = process.env.SEASON || 'off'
const report = { season, route, viewport: [width, height], frames, scenes: {} }
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
let browser
async function measure() {
  browser = await launch()
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: Number(process.env.DPR || 1),
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(new Error(msg.text()))
  })
  await page.addInitScript(timeGpuPasses)
  await page.addInitScript(countDraws)
  const start = Date.now()
  // QUERY adds parameters, such as `&clutter=140` for the spike.
  await page.goto(server.resolvedUrls.local[0] + `?season=${season}&seed=42` + (process.env.QUERY ?? ''))
  const enter = page.getByRole('button', { name: 'Enter garage' })
  await enter.waitFor(startup)
  await page.waitForFunction(() => !document.querySelector('main button').disabled, undefined, startup)
  report.load = {
    ms: Date.now() - start,
    ...(await page.evaluate(() => {
      const entries = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
      return {
        bytes: entries.reduce((sum, entry) => sum + entry.encodedBodySize, 0),
        requests: entries.length,
        heapBytes: performance.memory?.usedJSHeapSize,
      }
    })),
  }
  await enter.click()
  await settled(page, startup)
  const details = await page.evaluate(async () => {
    const canvas = document.querySelector('canvas')
    const size = [canvas.width, canvas.height]
    if (window.telemetry.backend === 'webgpu') {
      const adapter = await navigator.gpu.requestAdapter()
      return { gpu: `WebGPU ${adapter?.info.vendor} ${adapter?.info.architecture}`, size }
    }
    const gl = canvas.getContext('webgl2')
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return { gpu: info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL), size }
  })
  report.machine = { cpu: os.cpus()[0].model, chrome: browser.version(), power: power(), ...details }
  console.log({ outDir, ...report.machine, ...report.load })
  await mkdir('test-results', { recursive: true })
  async function sample(name, yaw, pitch, sweep = 0.15) {
    const stats = await page.evaluate(
      async ({ yaw, pitch, sweep, frames, warm }) => {
        const next = () => new Promise(requestAnimationFrame)
        const turn = (y, p) => {
          const [a, b] = window.telemetry.look
          window.dispatchEvent(
            new MouseEvent('mousemove', {
              movementX: Math.round((a - y) * 500),
              movementY: Math.round((b - p) * 500),
            }),
          )
        }
        turn(yaw, pitch)
        for (const start = performance.now(); performance.now() - start < warm; ) await next()
        let prev = await next()
        window.resetStats()
        const samples = []
        for (let i = 0; i < frames; i++) {
          turn(yaw + sweep * Math.sin((2 * Math.PI * (i + 1)) / frames), pitch)
          const now = await next()
          samples.push({ ms: now - prev, ...window.resetStats() })
          prev = now
        }
        // On WebGPU, a frame's cost adds its GPU time, read back after the sample, to its CPU time.
        // On WebGL2 the GPU part is the wait inside `gl.finish()`, already in the cost.
        const gpu = (await window.gpuTimes?.()) ?? {}
        for (const frame of samples) {
          const span = gpu[frame.window] ?? 0
          frame.cpu = frame.cost - frame.wait
          frame.gpu = frame.wait + span
          frame.cost += span
        }
        // An interval with no draw calls is a frame the game dropped. It counts against the frame rate only.
        const drawn = samples.filter((frame) => frame.calls)
        if (!drawn.length || drawn.some((frame) => !frame.triangles)) throw new Error('No geometry rendered during sample')
        const percentile = (key, p) =>
          drawn.map((s) => s[key]).sort((a, b) => a - b)[Math.ceil(drawn.length * p) - 1]
        return {
          frames,
          dropped: frames - drawn.length,
          fps: +((1000 * drawn.length) / samples.reduce((sum, s) => sum + s.ms, 0)).toFixed(1),
          medianMs: +percentile('cost', 0.5).toFixed(1),
          p95Ms: +percentile('cost', 0.95).toFixed(1),
          p99Ms: +percentile('cost', 0.99).toFixed(1),
          triangles: Math.round(percentile('triangles', 0.5)),
          draws: percentile('calls', 0.5),
          indirect: percentile('indirect', 0.5),
          gpuTimed: drawn.filter((frame) => frame.window in gpu).length,
          cpuP95Ms: +percentile('cpu', 0.95).toFixed(1),
          gpuP95Ms: +percentile('gpu', 0.95).toFixed(1),
        }
      },
      { yaw, pitch, sweep, frames, warm },
    )
    if (errors.length) throw new AggregateError(errors, 'Rendering errors')
    report.scenes[name] = stats
    console.log(name, stats)
    await page.screenshot({ path: 'test-results/perf-' + name + '.png', ...startup })
  }
  await sample('bench', 0.88, -0.185)
  await sample('house', -1.1, -0.12)
  await sample('driveway', Math.PI, 0.04)
  if (route === 'spawn') return
  // Release the movement key in the page on the first frame across each
  // waypoint so a slow run doesn't overshoot narrow doorways over CDP.
  async function walk(yaw, axis, goal) {
    await page.evaluate(
      async ({ yaw, axis, goal }) => {
        const read = () => window.telemetry.position
        const [angle, pitch] = window.telemetry.look
        window.dispatchEvent(
          new MouseEvent('mousemove', {
            movementX: Math.round((angle - yaw) * 500),
            movementY: Math.round((pitch + 0.1) * 500),
          }),
        )
        const sign = Math.sign(goal - read()[axis])
        const start = performance.now()
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
        while ((goal - read()[axis]) * sign > 0) {
          if (performance.now() - start > 10000) throw new Error('Blocked at ' + read())
          await new Promise(requestAnimationFrame)
        }
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }))
      },
      { yaw, axis, goal },
    )
  }
  await walk(Math.PI, 2, 4.75)
  await sample('street', Math.PI, -0.06)
  await walk(0, 2, 2.66)
  async function aim(z) {
    const angle = await page.evaluate((target) => {
      const [x, , z] = window.telemetry.position
      const [yaw, pitch] = window.telemetry.look
      const angle = -Math.atan2(3.2 - x, z - target)
      window.dispatchEvent(
        new MouseEvent('mousemove', {
          movementX: Math.round((yaw - angle) * 500),
          movementY: Math.round((pitch + 0.1) * 500),
        }),
      )
      return angle
    }, z)
    await page.waitForFunction(
      (y) => Math.abs(window.telemetry.look[0] - y) < 0.003,
      angle,
    )
    await field(page, 'portal.target', 'wall')
  }
  await aim(0.84)
  await page.mouse.down({ button: 'right' })
  await page.mouse.up({ button: 'right' })
  await field(page, 'portal.state', 'waiting')
  await aim(2.85)
  await page.mouse.down()
  await page.mouse.up()
  await field(page, 'portal.pair', 'local')
  await sample('linked', -1.24, -0.1)
  await page.keyboard.press('r')
  await field(page, 'portal.state', 'idle')
  const east = -Math.PI / 2
  await walk(0, 2, -3.53)
  await walk(east, 0, 5.08)
  await sample('kitchen', 0, -0.17)
  await walk(Math.PI, 2, -3.3)
  await walk(east, 0, 12.95)
  await walk(0, 2, -4.73)
  await walk(east, 0, 15.39)
  await walk(Math.PI, 2, -2.98)
  await sample('stairs', -0.893, 0.08)
  await walk(east, 0, 17.91)
  await walk(0, 2, -9.41)
  await sample('landing', 2.94, -0.569)
  // Fill the view with the closed slider to catch per-pixel glass lighting costs.
  await walk(east, 0, 20.26)
  await walk(Math.PI, 2, -5.08)
  await walk(east, 0, 22.14)
  await walk(Math.PI, 2, -3.49)
  await walk(east, 0, 23.84)
  await walk(Math.PI, 2, -3.04)
  await sample('balcony-glass', Math.PI, -0.06)
}
try {
  await measure()
  await writeFile(`test-results/performance-${season}.json`, JSON.stringify(report, null, 2) + '\n')
} finally {
  await browser?.close()
  await server.close()
}
