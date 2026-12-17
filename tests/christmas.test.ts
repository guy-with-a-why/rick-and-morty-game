import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Present, present, christmasSolids } from '../src/present'
import { Motion } from '../src/motion'
import RAPIER from '@dimforge/rapier3d-compat'
import * as T from 'three'
import { workshop } from '../src/workshop'
import { christmas, snowCover } from '../src/christmas'
await RAPIER.init()

const top = { x: present.x, y: present.y + present.height / 2, z: present.z }
function lookFrom(eye: { x: number; y: number; z: number }) {
  const d = { x: top.x - eye.x, y: top.y - eye.y, z: top.z - eye.z }
  const n = Math.hypot(d.x, d.y, d.z)
  return { x: d.x / n, y: d.y / n, z: d.z / n }
}

test('The present opens and closes only while the player looks at it from close by', () => {
  const gift = new Present()
  const eye = { x: present.x - 0.9, y: 1.65, z: present.z + 0.6 }
  assert.equal(gift.hint(eye, lookFrom(eye)), 'E   Open the present')
  assert.equal(gift.use(eye, { x: 0, y: 0, z: -1 }), false)
  assert.equal(gift.use(eye, { x: 0, y: 0, z: 1 }), false, 'Looking away')
  assert.equal(gift.use({ x: present.x - 3, y: 1.65, z: present.z }, lookFrom({ x: present.x - 3, y: 1.65, z: present.z })), false)
  assert.equal(gift.use(eye, lookFrom(eye)), true)
  assert.equal(gift.open, true)
  assert.equal(gift.hint(eye, lookFrom(eye)), '', 'No hint while the lid moves')
  for (let i = 0; i < 60; i++) gift.step(1 / 60)
  assert.equal(gift.progress, 1)
  assert.equal(gift.hint(eye, lookFrom(eye)), 'E   Close the present')
  gift.use(eye, lookFrom(eye))
  for (let i = 0; i < 60; i++) gift.step(1 / 60)
  assert.equal(gift.progress, 0)
})

test('The tree blocks the player without closing the patio doorway', () => {
  const run = (sim: Motion, ticks: number, yaw: number) => {
    for (let i = 0; i < ticks; i++) sim.step({ right: 0, forward: 1, yaw, sprint: false, jump: false })
    return sim.position
  }
  const blocked = new Motion({ x: 15.8, y: 0, z: -12.6 }, 'garage', christmasSolids)
  const open = new Motion({ x: 15.8, y: 0, z: -12.6 }, 'garage')
  assert.ok(run(open, 120, 0).z < -14.5, 'Without the tree the corner is open')
  assert.ok(run(blocked, 120, 0).z > -13.6, 'Walking south into the tree stops at it')
  const doorway = new Motion({ x: 14.27, y: 0, z: -13.2 }, 'garage', christmasSolids)
  const clear = new Motion({ x: 14.27, y: 0, z: -13.2 }, 'garage')
  assert.ok(Math.abs(run(doorway, 50, 0).z - run(clear, 50, 0).z) < 0.01, 'The approach to the patio door is unchanged')
})

function decorated() {
  const scene = new T.Scene()
  const shop = workshop(scene)
  const gift = new Present()
  const animate = christmas(scene, shop, gift)
  shop.finish()
  const bulbs = scene.children.find((o): o is T.InstancedMesh => o instanceof T.InstancedMesh)!
  const flakes = scene.children.find((o): o is T.Points => o instanceof T.Points)!
  return { scene, gift, animate, bulbs, flakes }
}

test('Tree lights stay inside the tree solid and eave lights hang outdoors', () => {
  const { bulbs } = decorated()
  const [x, , z, w, , d] = christmasSolids[0]
  const matrix = new T.Matrix4(), p = new T.Vector3()
  let inside = 0, outside = 0
  for (let i = 0; i < bulbs.count; i++) {
    bulbs.getMatrixAt(i, matrix)
    p.setFromMatrixPosition(matrix)
    if (Math.abs(p.x - x) < w / 2 && Math.abs(p.z - z) < d / 2 && p.y < 2.2) inside++
    else {
      outside++
      assert.ok(p.y > 2.5, `Eave bulb ${i} hangs at ${p.y.toFixed(2)} m`)
    }
  }
  assert.equal(inside, 72)
  assert.ok(outside > 150)
})

test('Lights twinkle and snow falls, and both hold still under reduced motion', () => {
  const { animate, bulbs, flakes } = decorated()
  const colors = () => Array.from(bulbs.instanceColor!.array)
  const time = (flakes.material as T.ShaderMaterial).uniforms.time
  animate(1, false)
  const first = colors()
  animate(2.5, false)
  assert.notDeepEqual(colors(), first)
  assert.equal(time.value, 2.5)
  animate(1, true)
  const still = colors()
  animate(9, true)
  assert.deepEqual(colors(), still)
  assert.equal(time.value, 0)
})

test('The present lid follows the present state', () => {
  const { scene, gift, animate } = decorated()
  const lid = scene.children.find(o => o instanceof T.Group && o.position.x === present.x)!.children[1]
  animate(0, false)
  assert.equal(lid.rotation.x, -0)
  gift.use({ x: present.x - 0.9, y: 1.65, z: present.z + 0.6 }, lookFrom({ x: present.x - 0.9, y: 1.65, z: present.z + 0.6 }))
  for (let i = 0; i < 60; i++) gift.step(1 / 60)
  animate(1, false)
  assert.ok(lid.rotation.x < -1.8)
})

test('Snow cover fades out at its edges and keeps grass showing through', () => {
  const map = snowCover(32, 15)
  const { data, width, height } = map.image as { data: Uint8Array; width: number; height: number }
  const alpha = (x: number, y: number) => data[(y * width + x) * 4 + 3]
  assert.equal(alpha(0, 0), 0)
  assert.equal(alpha(width - 1, height >> 1), 0)
  let covered = 0
  for (let i = 3; i < data.length; i += 4) covered += data[i] > 200 ? 1 : 0
  const share = covered / (width * height)
  assert.ok(share > 0.5 && share < 0.9, `${(share * 100).toFixed(0)}% fully covered`)
})
