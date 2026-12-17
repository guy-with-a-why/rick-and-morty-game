import { test } from 'node:test'
import assert from 'node:assert/strict'
import { onPress } from '../src/press'

const setup = () => {
  let presses = 0
  return { press: onPress(() => presses++), count: () => presses }
}
const touch = (timeStamp: number) => ({ pointerType: 'touch', timeStamp })

test('A touch presses on release, without waiting for a click', () => {
  const { press, count } = setup()
  press.lift(touch(1000))
  assert.equal(count(), 1)
})

test('The click the browser sends after a touch press is ignored', () => {
  const { press, count } = setup()
  press.lift(touch(1000))
  press.click({ timeStamp: 1080 })
  press.click({ timeStamp: 1600 })
  assert.equal(count(), 1)
  press.click({ timeStamp: 1601 })
  assert.equal(count(), 2)
})

test('Mouse and pen release leave the press to the click', () => {
  const { press, count } = setup()
  press.lift({ pointerType: 'mouse', timeStamp: 1000 })
  press.lift({ pointerType: 'pen', timeStamp: 1000 })
  assert.equal(count(), 0)
  press.click({ timeStamp: 1010 })
  assert.equal(count(), 1)
})

test('A click with no touch before it presses at once', () => {
  const { press, count } = setup()
  press.click({ timeStamp: 0 })
  assert.equal(count(), 1)
})
