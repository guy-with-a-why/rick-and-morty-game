// One continuous Chrome take driven entirely by mouse and keyboard events.
// Requires a production build, desktop Chrome and ffmpeg on PATH.
import { launch, startup } from './chrome.mjs'
import { preview } from 'vite'
import { mkdir, writeFile, mkdtemp, unlink, rmdir } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import assert from 'node:assert/strict'

await mkdir('test-results', { recursive: true })
const folder = await mkdtemp('test-results/take-')
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
let browser
try {
  browser = await launch()
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  page.on('pageerror', console.error)
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().startsWith('Route')) console.log(m.text())
  })
  await page.goto(server.resolvedUrls.local[0] + '?season=off&seed=42')
  const play = page.getByRole('button', { name: 'Enter garage' })
  await play.waitFor(startup)
  const capture = await page.context().newCDPSession(page)
  const frames = []
  capture.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const file = frames.length + '.jpg'
    frames.push({
      file,
      time: metadata.timestamp,
      save: writeFile(join(folder, file), Buffer.from(data, 'base64')),
    })
    void capture.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
  })
  await capture.send('Page.startScreencast', { format: 'jpeg', quality: 90, everyNthFrame: 1 })
  await play.click()
  await page.waitForFunction(() => !!document.pointerLockElement)
  const result = await page.evaluate(async () => {
    const state = () => window.telemetry
    const frame = async () => {
      await new Promise((resolve) => requestAnimationFrame(resolve))
      const elapsed = state().frame.ms
      if (elapsed > 34) console.log('Route slow frame', elapsed, state().position, state().portal.state)
      timings.push(elapsed)
    }
    const timings = [],
      crossings = []
    const until = async (check, label, timeout = 9000) => {
      const start = performance.now()
      while (!check()) {
        if (performance.now() - start > timeout) throw Error(label + ' ' + JSON.stringify(state()))
        await frame()
      }
    }
    // A string matches when the field includes it.
    const is = (path, expected) =>
      until(() => {
        const value = path.split('.').reduce((v, key) => v?.[key], state())
        return typeof value === 'string' && typeof expected === 'string' ? value.includes(expected) : value === expected
      }, path + ' ' + expected)
    const hold = async (ms) => {
      const start = performance.now()
      await until(() => performance.now() - start > ms, 'hold')
    }
    const walk = async (code, axis, goal, sign) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code }))
      await until(() => sign * (state().position[axis] - goal) >= 0, code)
      window.dispatchEvent(new KeyboardEvent('keyup', { code }))
      await frame()
    }
    const face = async (yaw, pitch, duration) => {
      const [y, p] = state().look
      const delta = Math.atan2(Math.sin(yaw - y), Math.cos(yaw - y))
      const start = performance.now()
      let dx = 0,
        dy = 0,
        t = 0
      while (t < 1) {
        await frame()
        t = Math.min(1, (performance.now() - start) / duration)
        const ease = t * t * (3 - 2 * t)
        const x = Math.round(-500 * delta * ease),
          v = Math.round((p - pitch) * 500 * ease)
        window.dispatchEvent(new MouseEvent('mousemove', { movementX: x - dx, movementY: v - dy }))
        dx = x
        dy = v
      }
      await frame()
    }
    const click = (button = 0) => document.dispatchEvent(new MouseEvent('mousedown', { button }))
    const clear = async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' }))
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyR' }))
      await is('portal.state', 'idle')
      await hold(280)
    }
    const milestone = (name) =>
      console.log('Route', name, state().position, state().detail.art, state().detail.morty)
    await hold(420)
    await face(-1.16, -0.23, 960)
    await is('detail.art', 'ready / garage')
    await hold(460)
    await face(0, -0.17, 580)
    await walk('KeyW', 2, -3.596, -1)
    await face(-Math.PI / 2, -0.14, 720)
    await walk('KeyW', 0, 4.62, 1)
    milestone('kitchen')
    await face(-1.02, -0.26, 430)
    await hold(370)
    await face(Math.PI / 2, -0.13, 1270)
    await walk('KeyW', 0, -0.11, -1)
    await face(-Math.PI, -0.08, 840)
    await walk('KeyW', 2, 2.77, 1)
    await face(-Math.PI / 2, -0.12, 840)
    const [x, , z] = state().position
    await face(-Math.atan2(3.2 - x, z - 0.84), -0.12, 390)
    click(2)
    await is('portal.state', 'waiting')
    await face(Math.PI / 2, -0.115, 1330)
    click()
    await is('portal.pair', 'local')
    milestone('link')
    await hold(600)
    await walk('KeyW', 0, -1.85, -1)
    await walk('KeyA', 2, 4.04, 1)
    await face(0.705, -0.22, 590)
    await is('detail.art', 'ready / waiting')
    milestone('through the link')
    await hold(1450)
    await clear()
    await face(Math.PI / 2, -0.16, 520)
    await walk('KeyD', 2, 2.87, -1)
    await walk('KeyS', 0, -0.18, 1)
    await face(-Math.PI / 2, -0.12, 1440)
    await hold(480)
    click()
    await is('portal.state', 'open')
    await hold(790)
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
    await is('room', 'lab')
    crossings.push(timings.length)
    milestone('away')
    await walk('KeyW', 2, 5.88, -1)
    await face(Math.PI, -0.08, 1720)
    await hold(510)
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
    await is('portal.trips', 2)
    crossings.push(timings.length)
    milestone('return')
    await walk('KeyW', 0, 0.36, -1)
    await clear()
    await face(-0.355, -0.18, 850)
    await hold(850)
    await face(Math.PI, -0.075, 1240)
    await walk('KeyW', 2, 16.88, 1)
    await face(0, 0.06, 1590)
    await walk('KeyD', 0, 7.99, 1)
    await face(0.21, 0.08, 480)
    await hold(1550)
    milestone('street')
    return { read: state(), timings, crossings }
  })
  await capture.send('Page.stopScreencast')
  assert.equal(result.read.room, 'garage')
  assert.equal(result.read.portal.trips, 2)
  await Promise.all(frames.map((f) => f.save))
  const list = frames
    .map(
      ({ file, time }, i) =>
        'file ' +
        file +
        '\noption framerate 1000\nduration ' +
        ((frames[i + 1]?.time ?? time + 0.033) - time).toFixed(5),
    )
    .join('\n')
  await writeFile(join(folder, 'frames.txt'), list + '\n')
  console.log(
    'Worst frame near each crossing (ms)',
    result.crossings.map((i) => Math.max(...result.timings.slice(i - 12, i + 12))),
  )
  const times = result.timings.sort((a, b) => a - b)
  console.log({
    frames: frames.length,
    seconds: frames.at(-1).time - frames[0].time,
    median: times[Math.floor(times.length * 0.5)],
    p95: times[Math.floor(times.length * 0.95)],
    max: times.at(-1),
  })
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    join(folder, 'frames.txt'),
    '-vf',
    'fps=30',
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '18',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    'test-results/demo.mp4',
  ])
  // Discard only the temporary frames generated by this successful take.
  for (const frame of frames) await unlink(join(folder, frame.file))
  await unlink(join(folder, 'frames.txt'))
  await rmdir(folder)
} finally {
  await browser?.close()
  await server.close()
}
