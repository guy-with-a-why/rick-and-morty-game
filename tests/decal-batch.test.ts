import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { atlasUv, batchable, batchDecals, pack, sheet, tileSize } from '../src/decal-batch'
import { cell } from '../src/cells'

const drawn: unknown[][] = []
const canvas = (width: number, height: number) => ({
  width,
  height,
  getContext: () => ({ drawImage: (...args: unknown[]) => drawn.push(args), imageSmoothingQuality: 'low' }) as unknown as CanvasRenderingContext2D,
})
const image = (width: number, height: number) => ({ width, height }) as unknown as HTMLCanvasElement

function decal(scene: T.Object3D, w = 0.3, h = 0.2, px = 300, transparent = true) {
  const map = new T.Texture(image(px, Math.round((px * h) / w)))
  map.colorSpace = T.SRGBColorSpace
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map, transparent, depthWrite: !transparent }))
  scene.add(mesh)
  return mesh
}

test('Packed tiles stay on their sheet and never overlap, gutters included', () => {
  const tiles = Array.from({ length: 300 }, (_, i) => ({ w: 40 + ((i * 97) % 500), h: 30 + ((i * 61) % 420) }))
  const { places, heights } = pack(tiles)
  const boxes = places.map((p, i) => ({ ...p, w: tiles[i].w, h: tiles[i].h }))
  for (const b of boxes) {
    assert.ok(b.x >= 4 && b.y >= 4 && b.x + b.w + 4 <= sheet && b.y + b.h + 4 <= heights[b.atlas])
  }
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j]
      if (a.atlas !== b.atlas) continue
      const apart = a.x + a.w + 4 <= b.x - 4 || b.x + b.w + 4 <= a.x - 4 || a.y + a.h + 4 <= b.y - 4 || b.y + b.h + 4 <= a.y - 4
      assert.ok(apart, `tiles ${i} and ${j} overlap`)
    }
  assert.ok(heights.length > 1, 'an overfull sheet starts another')
  for (const h of heights) assert.equal(2 ** Math.round(Math.log2(h)), h)
})

test('Tiles keep painted detail up to the density cap', () => {
  assert.deepEqual(tileSize({ w: 300, h: 200 }, { w: 0.3, h: 0.2 }), { w: 300, h: 200 })
  assert.deepEqual(tileSize({ w: 1000, h: 500 }, { w: 0.1, h: 0.05 }), { w: 205, h: 102 })
})

test('Plane corners map onto their tile corners', () => {
  const place = { atlas: 0, x: 100, y: 50 }, tile = { w: 200, h: 100 }, size = { w: 1000, h: 500 }
  assert.deepEqual(atlasUv(0, 1, place, tile, size, true), [0.1, 0.9])
  assert.deepEqual(atlasUv(1, 0, place, tile, size, true), [0.3, 0.7])
  assert.deepEqual(atlasUv(0, 0, place, tile, size, false), [0.1, 0.9])
})

test('Only untouched static decals join an atlas', () => {
  const scene = new T.Scene()
  assert.ok(batchable(decal(scene), scene))
  const glowing = decal(scene)
  ;(glowing.material as T.MeshStandardMaterial).emissive.set('#fff')
  const cut = decal(scene)
  ;(cut.material as T.MeshStandardMaterial).alphaTest = 0.5
  const tiled = decal(scene)
  ;(tiled.material as T.MeshStandardMaterial).map!.wrapS = T.RepeatWrapping
  const huge = decal(scene, 1, 1, 2048)
  const hidden = decal(scene)
  hidden.visible = false
  const carried = decal(new T.Group())
  for (const mesh of [glowing, cut, tiled, huge, hidden, carried]) assert.equal(batchable(mesh, scene), false)
})

test('Batching merges static decals per cell and leaves the rest alone', () => {
  const scene = new T.Scene()
  const near = [decal(scene), decal(scene), decal(scene, 0.3, 0.2, 300, false)]
  near[1].position.set(1, 0, 1)
  const far = decal(scene)
  far.position.set(9, 0, 9)
  const kept = decal(scene)
  ;(kept.material as T.MeshStandardMaterial).alphaTest = 0.5
  drawn.length = 0
  const shade = (m: T.MeshStandardMaterial) => m
  assert.equal(batchDecals(scene, [...near, far, kept], shade, canvas), 4)
  assert.equal(kept.parent, scene)
  for (const mesh of [...near, far]) assert.equal(mesh.parent, null)
  const batches = scene.children.filter((o): o is T.Mesh => o !== kept && o instanceof T.Mesh)
  assert.equal(batches.length, 3, 'one opaque and one transparent batch near the origin, one far')
  assert.equal(new Set(batches.map(b => b.material)).size, 2, 'batches of one style share a material')
  for (const b of batches) {
    const uv = b.geometry.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) assert.ok(uv.getX(i) > 0 && uv.getX(i) < 1 && uv.getY(i) > 0 && uv.getY(i) < 1)
  }
  assert.equal(drawn.length, 4 * 5, 'each tile paints its face and four gutters')
})

test('Pieces wider than their cell join the shell', () => {
  assert.equal(cell({ x: 1, z: -1 }, { x: 1, z: 1 }), '4/0/-1')
  assert.equal(cell({ x: 30, z: 0 }, { x: 1, z: 1 }), '12/2/0')
  assert.equal(cell({ x: 1, z: 1 }, { x: 5, z: 1 }), 'shell')
})
