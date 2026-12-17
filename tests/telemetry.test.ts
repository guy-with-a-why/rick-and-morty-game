import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createTelemetry, panel, portalState } from '../src/telemetry'

test('telemetry starts in the menu with no room or body', () => {
  const t = createTelemetry()
  assert.equal(t.version, 1)
  assert.equal(t.build, 'three')
  assert.equal(t.backend, 'webgl2')
  assert.equal(t.state, 'menu')
  assert.equal(t.room, null)
  assert.equal(t.grounded, null)
  assert.deepEqual(t.portal, { state: 'idle', target: null, pair: null, trips: 0 })
  assert.deepEqual(t.frame, { count: 0, ms: 0 })
})

test('telemetry survives a round trip through JSON', () => {
  const t = createTelemetry()
  assert.deepEqual(JSON.parse(JSON.stringify(t)), t)
})

test('portal state ranks preparing over closing over open over waiting', () => {
  assert.equal(portalState(true, true, true, true), 'preparing')
  assert.equal(portalState(false, true, true, true), 'closing')
  assert.equal(portalState(false, false, true, true), 'open')
  assert.equal(portalState(false, false, false, true), 'waiting')
  assert.equal(portalState(false, false, false, false), 'idle')
})

test('the panel shows every field on its own line', () => {
  const t = createTelemetry()
  t.state = 'active'
  t.room = 'lab'
  t.position = [1, 0.5, -2.25]
  t.look = [0.88, -0.185]
  t.grounded = true
  t.portal = { state: 'open', target: 'wall', pair: 'wall → B1', trips: 3 }
  t.frame = { count: 9, ms: 16.66 }
  t.detail = { seed: 42, art: 'Neutral / resting', morty: [3.214, -1], house: 'TV on', jerry: 'golf lean 1.00', breeze: 'still' }
  assert.deepEqual(panel(t).split('\n'), [
    'WORLD   Underground B',
    'FRAME   16.7 ms',
    'XYZ     1.000 0.500 -2.250',
    'STATE   active / ground',
    'LOOK    0.880 -0.185',
    'PORTAL  open',
    'TARGET  wall',
    'PAIR    wall → B1',
    'SEED    42   TRIPS  3',
    'ART     Neutral / resting',
    'MORTY   3.21 -1.00',
    'HOUSE   TV on',
    'JERRY   golf lean 1.00',
    'BREEZE  still',
  ])
})

test('the panel marks a local pair, a blocked aim and missing detail', () => {
  const t = createTelemetry()
  t.portal.pair = 'local'
  const lines = panel(t).split('\n')
  assert.equal(lines[0], 'WORLD   —')
  assert.equal(lines[3], 'STATE   menu / air')
  assert.equal(lines[6], 'TARGET  blocked')
  assert.equal(lines[7], 'PAIR    local · left ↔ right')
  assert.equal(lines[9], 'ART     —')
  assert.equal(lines[10], 'MORTY   —')
})
