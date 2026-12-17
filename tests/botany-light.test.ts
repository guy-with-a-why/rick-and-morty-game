import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { botanyLight } from '../src/botany-light'
import { pitcherBed } from '../src/underground-plan'

function leaf(x: number, z: number) {
  const mesh = new T.Mesh(new T.BoxGeometry(0.3, 0.3, 0.3), new T.MeshLambertMaterial())
  mesh.position.set(x, 1.2, z)
  return mesh
}

// Compiles the shared material against a stand-in shader and counts the shaded cells.
function light(room: T.Group) {
  const lamp = botanyLight(room)
  const material = (room.getObjectByProperty('type', 'Mesh') as T.Mesh).material as T.MeshLambertMaterial
  const shader = { uniforms: {}, vertexShader: '', fragmentShader: '#include <opaque_fragment>' } as never as T.WebGLProgramParametersWithUniforms
  material.onBeforeCompile(shader, undefined as never)
  const cells = (shader.uniforms.roomVolume.value as T.Data3DTexture).image.data as Uint8Array
  return { lamp, shader, shaded: cells.reduce((sum, cell) => sum + Number(cell > 0), 0) }
}

test('Botany shares one room material and only fixed specimens cast shade', () => {
  const room = new T.Group()
  const fixed = leaf(pitcherBed.x + 1.5, pitcherBed.z)
  const crown = new T.Group()
  crown.name = 'Trumpet crown'
  const moving = leaf(pitcherBed.x, pitcherBed.z)
  crown.add(moving)
  room.add(fixed, crown)
  const { lamp, shader, shaded } = light(room)
  assert.equal(fixed.material, moving.material)
  assert.ok(shaded > 0, 'The fixed leaf shades the room')
  assert.equal(shader.uniforms.growLight, lamp)
  assert.match(shader.fragmentShader, /uniform float growLight/)

  const alone = new T.Group()
  const lever = new T.Group()
  lever.name = 'Grow lamp lever'
  lever.add(leaf(pitcherBed.x, pitcherBed.z))
  alone.add(lever)
  assert.equal(light(alone).shaded, 0, 'Moving parts leave no permanent shade')
})
