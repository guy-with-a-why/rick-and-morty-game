import { test } from 'node:test'
import assert from 'node:assert/strict'
import { seasonFor } from '../src/season'

test('Christmas runs from 1 December to 6 January inclusive', () => {
  assert.equal(seasonFor(new Date(2026, 10, 30, 23, 59)), 'off')
  assert.equal(seasonFor(new Date(2026, 11, 1, 0, 0)), 'christmas')
  assert.equal(seasonFor(new Date(2026, 11, 25)), 'christmas')
  assert.equal(seasonFor(new Date(2027, 0, 6, 23, 59)), 'christmas')
  assert.equal(seasonFor(new Date(2027, 0, 7, 0, 0)), 'off')
  assert.equal(seasonFor(new Date(2027, 6, 1)), 'off')
})

test('The season parameter forces Christmas on or off and ignores anything else', () => {
  assert.equal(seasonFor(new Date(2027, 6, 1), 'christmas'), 'christmas')
  assert.equal(seasonFor(new Date(2026, 11, 25), 'off'), 'off')
  assert.equal(seasonFor(new Date(2026, 11, 25), 'summer'), 'christmas')
  assert.equal(seasonFor(new Date(2027, 6, 1), null), 'off')
})
