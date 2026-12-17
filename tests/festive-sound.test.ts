import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FestiveSound } from '../src/festive-sound'
import { Present, present } from '../src/present'
import cues from '../src/sounds.json'

function recorder() {
  const calls: { kind: string; name: string; volume: number; position?: unknown }[] = []
  return {
    calls,
    loop: (_id: string, name: string, volume: number) => void calls.push({ kind: 'loop', name, volume }),
    cue: (name: string, volume: number, _rate?: number, position?: unknown) =>
      void calls.push({ kind: 'cue', name, volume, position }),
  }
}
const eye = { x: present.x - 0.9, y: 1.65, z: present.z + 0.6 }
const look = { x: 0.9, y: present.y + present.height / 2 - 1.65, z: -0.6 }

test('The bank holds both festive cues', () => {
  assert.ok('bells' in cues && 'winter' in cues)
})

test('Winter wind follows open air and sleigh bells ring now and then', () => {
  const mix = recorder()
  const sound = new FestiveSound(mix as never, new Present(), () => 0.5)
  sound.update(1, 0)
  sound.update(0.1, 1)
  const wind = mix.calls.filter(c => c.name === 'winter').map(c => c.volume)
  assert.ok(wind[0] > wind[1] * 5)
  assert.equal(mix.calls.filter(c => c.name === 'bells').length, 0)
  for (let t = 2; t < 120; t++) sound.update(1, t)
  const rings = mix.calls.filter(c => c.name === 'bells').length
  assert.ok(rings >= 2 && rings <= 4, `${rings} rings in two minutes`)
})

test('Opening the present rings its bells there, and closing it thuds', () => {
  const mix = recorder()
  const gift = new Present()
  const sound = new FestiveSound(mix as never, gift, () => 0.5)
  sound.update(1, 0)
  gift.use(eye, look)
  sound.update(1, 0.1)
  for (let i = 0; i < 60; i++) gift.step(1 / 60)
  gift.use(eye, look)
  sound.update(1, 1.2)
  const cuesAtLid = mix.calls.filter(c => c.kind === 'cue' && c.position)
  assert.deepEqual(cuesAtLid.map(c => c.name), ['bells', 'box'])
})
