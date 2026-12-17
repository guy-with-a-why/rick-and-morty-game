import { launch, startup } from './chrome.mjs'
import assert from 'node:assert/strict'
import { mkdir, readdir } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { preview } from 'vite'
import { field, read as telemetry } from './telemetry.mjs'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
let browser
try {
  browser = await launch()
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e)
    console.error(e)
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text())
      console.error(msg.text())
    }
  })
  await page.goto(server.resolvedUrls.local[0] + '?season=off&seed=42&delay=650')
  page.setDefaultTimeout(7000)
  const button = page.getByRole('button')
  // The six-second splash and shader warmup can outlast an in-game action.
  const enter = page.getByRole('button', { name: 'Enter garage' })
  await enter.waitFor(startup)
  // Both worlds and all items preload before the menu opens.
  const assets = (await readdir('public', { recursive: true, withFileTypes: true }))
    .filter(entry => entry.isFile() && !entry.name.startsWith('.'))
    .map(entry => '/' + relative('public', join(entry.parentPath, entry.name)).split(sep).join('/'))
  const loaded = await page.evaluate(() =>
    performance.getEntriesByType('resource').map(entry => new URL(entry.name).pathname),
  )
  assert.deepEqual(assets.filter(path => !loaded.includes(path)), [], 'Unused public assets')
  await page.evaluate(() => document.fonts.ready)
  await mkdir('test-results', { recursive: true })
  await page.screenshot({ path: 'test-results/garage.png' })
  await button.click()
  await page.waitForFunction(() => document.pointerLockElement !== null)
  assert.equal(await page.locator('pre').isVisible(), false)
  await page.keyboard.press('F3')
  const read = () => telemetry(page)
  await field(page, 'grounded', true)
  const turn = async (dx, dy = 0) => {
    await page.evaluate(
      ([movementX, movementY]) => window.dispatchEvent(new MouseEvent('mousemove', { movementX, movementY })),
      [dx, dy],
    )
  }
  const shot = async (name) => {
    await page.keyboard.press('F3')
    await page.screenshot({ path: 'test-results/' + name + '.png' })
    await page.keyboard.press('F3')
  }
  const art = (text) => field(page, 'detail.art', text)
  await art(' / adjust / ')
  await page.keyboard.press('e')
  await art('lifting')
  await art('resting')
  await art('idle / morty')
  for (const light of ['Neutral', 'Portal green', 'Daylight']) {
    await page.keyboard.press('l')
    await field(page, 'detail.art', light)
    await page.waitForFunction(() => document.querySelector('#notice').hidden)
    await art('resting / idle / morty')
    await shot(light.split(' ')[0].toLowerCase())
  }
  await page.keyboard.down('f')
  await art('inspecting')
  await page.waitForTimeout(330)
  await shot('inspect')
  await page.mouse.wheel(0, 120)
  await art('open / front')
  await page.waitForTimeout(300)
  await shot('front')
  await page.mouse.wheel(0, -120)
  await art('open / inspecting')
  await page.waitForTimeout(500)
  await page.mouse.wheel(0, -120)
  await art('open / profile')
  await page.waitForTimeout(300)
  await shot('profile')
  await page.keyboard.up('f')
  await art('open / ready')
  if (process.env.ART_REVIEW) {
    await page.keyboard.press('F3')
    await mkdir('test-results/turn', { recursive: true })
    for (let i = 0; i < 36; i++) {
      await turn(6)
      await page.screenshot({ path: 'test-results/turn/' + String(i).padStart(2, '0') + '.png' })
    }
    await turn(-216)
    await page.keyboard.press('F3')
  }
  const click = async (button = 'left') => {
    await page.mouse.down({ button })
    await page.mouse.up({ button })
  }
  const keyUntil = async (key, axis, threshold, sign) => {
    await page.keyboard.down(key)
    await page.waitForFunction(
      ([axis, threshold, sign]) => {
        const coord = window.telemetry.position[axis]
        return sign * (coord - threshold) > 0
      },
      [axis, threshold, sign],
    )
    await page.keyboard.up(key)
  }
  const clearPair = async () => {
    await page.keyboard.press('r')
    await field(page, 'portal.state', 'idle')
  }
  const face = async (yaw, pitch = -0.095) => {
    const [y, p] = (await read()).look
    await turn(Math.round((y - yaw) * 500), Math.round((p - pitch) * 500))
    await page.waitForFunction(
      ([yaw, pitch]) => {
        const [y, p] = window.telemetry.look
        return Math.abs(y - yaw) < 0.003 && Math.abs(p - pitch) < 0.003
      },
      [yaw, pitch],
    )
  }
  await page.waitForTimeout(540)
  await face(-1.04, -0.36)
  await art('morty / calm / open')
  await shot('morty-daylight')
  for (const light of ['Neutral', 'Portal green', 'Daylight']) {
    await page.keyboard.press('l')
    await field(page, 'detail.art', light)
    await page.waitForFunction(() => document.querySelector('#notice').hidden)
    if (light !== 'Daylight') {
      await art('morty / calm / open')
      await shot(light === 'Neutral' ? 'morty-neutral' : 'morty-green')
    }
  }
  await face(-1.312, -0.143)
  await shot('kitchen-door')
  await face(Math.PI)
  await shot('bay')
  await keyUntil('w', 2, 2.77, 1)
  await face(0)
  await shot('reverse')
  await keyUntil('s', 2, 9.45, 1)
  await face(0, 0.142)
  await shot('driveway')
  await keyUntil('s', 2, 16.9, 1)
  await keyUntil('d', 0, 8.68, 1)
  await face(0, 0.06)
  await shot('sidewalk')
  await face(-0.586, 0.055)
  await shot('house-wing')
  await page.keyboard.press('e')
  await page.getByText('Move closer to the workbench').waitFor()
  await face(0)
  await keyUntil('a', 0, -0.078, -1)
  await keyUntil('w', 2, 2.87, -1)
  await face(-Math.PI / 2)
  await field(page, 'portal.target', 'wall')
  // Both buttons must leave a valid wall alone while using the XP20.
  await page.mouse.wheel(0, 120)
  await art(' / xp20 / ')
  assert.equal(await page.locator('#aim').isVisible(), false)
  await page.mouse.down()
  await art(' / xp20 running / ')
  await shot('xp20')
  await page.mouse.up()
  await art(' / xp20 / ')
  await click('right')
  await page.mouse.wheel(0, 120)
  await art(' / meeseeks / ')
  assert.equal(await page.locator('#aim').isVisible(), false)
  await shot('meeseeks-box')
  await page.mouse.down()
  await art(' / meeseeks pressing / ')
  await art(' / meeseeks / ')
  await page.mouse.up()
  await click('right')
  assert.equal((await read()).portal.state, 'idle')
  await page.mouse.wheel(0, 120)
  await field(page, 'portal.target', 'wall')
  assert.equal(await page.locator('#aim').isVisible(), true)
  await page.screenshot({ path: 'test-results/debug.png' })
  const start = await read()
  console.log(start)
  assert.equal(start.portal.state, 'idle')
  assert.match(start.portal.target, /wall/)
  // Place both ends in the clear bay on the right, ahead of the rack.
  const [x, , z] = start.position
  await face(-Math.atan2(3.2 - x, z - 0.84))
  await field(page, 'portal.target', 'wall')
  await click('right')
  await field(page, 'portal.state', 'waiting')
  await click()
  await page.getByText('Choose a different spot for the second portal').waitFor()
  await face(-Math.PI / 2)
  await click()
  await field(page, 'portal.state', 'preparing')
  await field(page, 'portal.pair', 'local')
  await art('resting / idle')
  await face(-1.24)
  await shot('local')
  await face(-Math.PI / 2)
  await page.keyboard.down('w')
  await field(page, 'portal.trips', 1)
  await keyUntil('w', 0, 2.1, -1)
  assert.equal((await read()).room, 'garage')
  await page.keyboard.down('s')
  await field(page, 'portal.trips', 2)
  await keyUntil('s', 0, 1.9, -1)
  assert.equal((await read()).room, 'garage')
  await clearPair()
  await keyUntil('s', 0, 0.1, -1)
  console.log('Passed right-first link, overlap rejection, local crossings and reset.')
  await click()
  await art('recoil')
  await field(page, 'portal.state', 'preparing')
  await field(page, 'portal.state', 'open')
  await art('resting / idle')
  console.log(await read())
  assert.match((await read()).portal.pair, /wall → B1/)
  await shot('opening')
  // Sidestep, then recenter. The opaque world link must stay fixed.
  await keyUntil('a', 2, 2.16, -1)
  await shot('side')
  assert.match((await read()).portal.pair, /wall → B1/)
  await keyUntil('d', 2, 2.76, 1)
  await page.keyboard.down('w')
  await field(page, 'room', 'lab')
  await page.keyboard.up('w')
  await field(page, 'portal.trips', 3)
  console.log(await read())
  await shot('lab')
  assert.match((await read()).portal.pair, /B1 → wall/)
  await keyUntil('w', 2, 5.8, -1)
  await turn(1571)
  await shot('return')
  await turn(-1571)
  await page.keyboard.down('s')
  await field(page, 'room', 'garage')
  await page.keyboard.up('s')
  await field(page, 'portal.trips', 4)
  await keyUntil('s', 0, 0.31, -1)
  console.log(await read())
  // A floor shot must leave the wall pair unchanged.
  await turn(0, 550)
  await field(page, 'portal.target', null)
  await click()
  await page.getByText('Aim at a clear wall').waitFor()
  assert.match((await read()).portal.pair, /wall → B1/)
  await turn(0, -550)
  await clearPair()
  await field(page, 'portal.target', 'wall')
  await click()
  await field(page, 'portal.state', 'open')
  assert.match((await read()).portal.pair, /wall → A1/)
  await shot('wall')
  // Re-aim at the same opening, then sprint through before replacement finishes.
  await click()
  await field(page, 'portal.state', 'preparing')
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await field(page, 'portal.trips', 5)
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  assert.match((await read()).portal.pair, /A1 → wall/)
  await page.keyboard.down('s')
  await field(page, 'portal.trips', 6)
  await page.keyboard.up('s')
  await keyUntil('s', 0, 1.64, -1)
  await face(Math.PI / 2)
  await field(page, 'portal.target', 'wall')
  await click('right')
  await field(page, 'portal.pair', 'local')
  await art('resting / idle')
  await shot('linked')
  await face(-Math.PI / 2)
  await clearPair()
  console.log('Passed wall-only round trips and rejected floor shot, replacement cancellation and closure.')

  await page.mouse.move(800, 425)
  await page.keyboard.down('w')
  await page.waitForFunction(
    (initial) => window.telemetry.position.some((value, i) => value.toFixed(3) !== initial[i].toFixed(3)),
    start.position,
  )
  await page.keyboard.up('w')
  const moved = await read()
  console.log(moved)
  assert.notDeepEqual(start.look, moved.look)
  await page.keyboard.press('Space')
  await field(page, 'grounded', false)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Resume' }).waitFor()
  await field(page, 'state', 'paused')
  const paused = await read()
  console.log(paused)
  assert.equal(paused.grounded, false)
  await page.waitForTimeout(500)
  assert.deepEqual((await read()).position.map((n) => n.toFixed(3)), paused.position.map((n) => n.toFixed(3)))
  await button.click()
  await page.waitForFunction(() => window.telemetry.state === 'active' && window.telemetry.grounded)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await page.waitForFunction(() => !document.pointerLockElement && !document.querySelector('main').hidden)
  await page.goto(server.resolvedUrls.local[0] + '?season=off&seed=42')
  await enter.click(startup)
  await page.waitForFunction(() => document.pointerLockElement !== null)
  await page.keyboard.press('F3')
  await field(page, 'grounded', true)
  await face(-1.17, -0.265)
  // The companion passes the doorway during the opening hand gesture.
  await art(' / walking')
  await page.waitForFunction(() => Math.trunc(window.telemetry.detail.morty[0]) === 3)
  await shot('doorway-walk')
  await art('ready / garage')
  await face(-0.865, -0.4)
  await keyUntil('w', 0, 0.67, 1)
  async function faceCompanion() {
    const { position: [x, , z], detail: { morty: [mx, mz] } } = await read()
    const gap = Math.hypot(x - mx, z - mz)
    await face(Math.atan2(x - mx, z - mz), -Math.atan2(0.65, gap))
    return gap
  }
  await art('ready / waiting')
  await faceCompanion()
  await page.waitForFunction(() => document.querySelector('#notice').hidden)
  await art('morty / grin / blink')
  await art('morty / grin / open')
  await shot('morty-close')
  const [mx, , mz] = (await read()).position
  await face(-Math.atan2(3.2 - mx, mz - 1.6), -0.1)
  await field(page, 'portal.target', 'wall')
  await click()
  await faceCompanion()
  await art('morty / gasp / open')
  await page.waitForTimeout(240)
  await shot('morty-reaction')
  await art('morty / grin / open')
  await clearPair()
  await face(0)
  await keyUntil('w', 2, -4, -1)
  await faceCompanion()
  await page.waitForTimeout(650)
  await shot('morty-side')
  await face(0)
  await keyUntil('d', 0, 2.52, 1)
  await art('ready / waiting')
  assert.ok(await faceCompanion() < 3.7, 'Morty should catch up after the turn')
  await page.waitForTimeout(650)
  await shot('morty-follow')
  // Center the capsule in the open kitchen threshold.
  await face(0)
  await keyUntil('s', 2, -3.695, 1)
  await face(-Math.PI / 2, -0.19)
  await keyUntil('w', 0, 4.54, 1)
  await shot('kitchen')
  await face(0.5 * Math.PI, -0.21)
  await shot('kitchen-return')
  await keyUntil('w', 0, 0.41, -1)
  assert.equal((await read()).grounded, true)
  console.log('Passed kitchen threshold in both directions.')
  console.log('Passed Morty lighting, approach, blink, portal reaction, recovery and walk around.')
  console.log('Passed lighting, mug lift and return, blink, recoil and sidewalk walk.')
  assert.deepEqual(errors, [])
  console.log('Passed pointer lock, look, movement, debug, mid-jump pause/resume and blur')
} finally {
  await browser?.close()
  await server.close()
}
