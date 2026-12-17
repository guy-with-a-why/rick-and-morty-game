import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { launch, startup } from './chrome.mjs'
import { field, read } from './telemetry.mjs'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const portrait = { width: 390, height: 844 }
const landscape = { width: 844, height: 390 }
let browser
try {
  browser = await launch()
  const page = await browser.newPage({ viewport: portrait, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  const errors = []
  page.on('pageerror', e => errors.push(e))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  const session = await page.context().newCDPSession(page)
  const touch = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
  const center = async selector => {
    const { x, y, width, height } = await page.locator(selector).boundingBox()
    return { x: x + width / 2, y: y + height / 2, id: 1 }
  }
  const tap = action => page.locator('[data-action="' + action + '"]').tap()
  const art = text => field(page, 'detail.art', text)
  const where = async () => (await read(page)).position.map(n => n.toFixed(3)).join(' ')
  const shot = name => page.screenshot({ path: 'test-results/mobile-' + name + '.png', scale: 'css' })
  await mkdir('test-results', { recursive: true })
  await page.goto(server.resolvedUrls.local[0] + '?season=off&seed=42')
  await page.locator('#rotate').waitFor()
  await page.locator('#loading').waitFor({ state: 'detached', ...startup })
  page.setDefaultTimeout(6000)
  assert.ok(await page.locator('main button').isHidden())
  await shot('portrait')
  for (const viewport of [{ width: 568, height: 320 }, landscape]) {
    await page.setViewportSize(viewport)
    await page.locator('main button').waitFor()
    assert.ok(await page.locator('#rotate').isHidden())
    assert.ok(await page.locator('aside').isHidden())
    await shot('menu-' + viewport.width)
  }
  await page.locator('main button').tap()
  await page.waitForFunction(() => window.telemetry.state === 'active' && window.telemetry.grounded)
  assert.ok(await page.evaluate(() => !document.pointerLockElement))
  await shot('play')
  const resume = page.getByRole('button', { name: 'Resume' })
  await tap('pause')
  await resume.tap()
  await page.waitForFunction(() => window.telemetry.state === 'active' && window.telemetry.grounded)
  assert.ok((await read(page)).position.every(Number.isFinite))
  await tap('use')
  await art('lifting')
  await tap('light')
  await art('Neutral')
  await tap('sound')
  assert.equal(await page.locator('#sound-toggle').isChecked(), false)
  await tap('sound')
  await tap('inspect')
  await art(' / inspecting / ')
  const finger = { x: 230, y: 170, id: 2 }
  const swipe = async dx => {
    await touch('touchStart', finger)
    await touch('touchMove', { ...finger, x: finger.x + dx })
    await touch('touchEnd')
  }
  await swipe(80)
  await art(' / front / ')
  await tap('inspect')
  await tap('item')
  await art(' / xp20 / ')
  await touch('touchStart', await center('[data-action="primary"]'))
  await art('xp20 running')
  await touch('touchCancel')
  await art(' / xp20 / ')
  await tap('item')
  await art(' / meeseeks / ')
  await tap('primary')
  await art('meeseeks pressing')
  await tap('item')
  await art(' / ready / ')

  // Turn from the workbench to the clear right wall, then open a portal.
  await swipe(350)
  await swipe(350)
  await field(page, 'portal.target', 'wall')
  await tap('link')
  await field(page, 'portal.state', 'waiting')
  await tap('clear')
  await field(page, 'portal.state', 'idle')
  await tap('primary')
  await field(page, 'portal.state', 'open')
  await shot('portal')
  await tap('clear')
  await field(page, 'portal.state', 'idle')
  await tap('jump')
  await page.waitForFunction(() => window.telemetry.state === 'active' && window.telemetry.grounded === false)
  await page.waitForFunction(() => window.telemetry.state === 'active' && window.telemetry.grounded)
  const stick = await center('#stick')
  const pushed = { ...stick, y: stick.y - 52 }
  const before = await where()
  const { look } = await read(page)
  await touch('touchStart', stick)
  await touch('touchMove', pushed)
  await touch('touchStart', pushed, finger)
  await touch('touchMove', pushed, { ...finger, x: 300, y: 200 })
  await page.locator('#stick.sprinting').waitFor()
  await page.waitForFunction(old => window.telemetry.look.some((value, i) => value.toFixed(3) !== old[i].toFixed(3)), look)
  assert.notEqual(await where(), before)
  await page.setViewportSize(portrait)
  await page.locator('#rotate').waitFor()
  await page.waitForFunction(() => window.telemetry.state === 'paused' && window.telemetry.grounded)
  await touch('touchEnd')
  await page.setViewportSize(landscape)
  await resume.tap()
  await page.waitForFunction(() => window.telemetry.state === 'active' && window.telemetry.grounded)
  const resumed = await where()
  await page.waitForTimeout(300)
  assert.equal(await where(), resumed, 'Rotation releases the stick')
  for (const viewport of [{ width: 568, height: 320 }, { width: 1024, height: 768 }]) {
    await page.setViewportSize(viewport)
    await page.waitForFunction(() => document.querySelector('canvas').clientWidth === innerWidth)
    const controls = await page.locator('#touch-controls button:visible, #stick').evaluateAll(elements =>
      elements.map(element => element.getBoundingClientRect().toJSON()))
    for (const box of controls) {
      assert.ok(box.width >= 44 && box.height >= 44)
      assert.ok(box.x >= 0 && box.y >= 0 && box.right <= viewport.width && box.bottom <= viewport.height)
    }
    await shot('play-' + viewport.width)
  }
  assert.deepEqual(errors, [])
  console.log('Passed portrait, touch actions, simultaneous movement and look, cancellation and resume.')
} finally {
  await browser?.close()
  await server.close()
}
