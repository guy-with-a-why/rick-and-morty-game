import * as T from 'three'
import { wing } from './house-plan'
import { deckStart } from './upstairs-plan'
import { roofline } from './roof'
import { present, tree, type Present } from './present'
import type { Workshop } from './workshop'

type Point = [number, number, number]
const snow = '#f4f8ff'
const bulbColors = ['#ff4b45', '#46f07a', '#4aa8ff', '#ffb444', '#fff0c4']

// Tiers as [base height, radius, height]. The envelope of their rims carries the lights.
const tiers: Point[] = [[0.3, 0.58, 0.72], [0.74, 0.48, 0.66], [1.12, 0.37, 0.6], [1.46, 0.25, 0.56]]
const crown = 2.02
const envelope = (y: number) => tree.radius * Math.max(0.06, 1 - (y - 0.3) / (crown - 0.3))

// A string hangs from a hook every `span` metres with a shallow sag between hooks.
function strand(from: Point, to: Point, spacing: number, span = 1.15, sag = 0.09): Point[] {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2])
  const count = Math.max(2, Math.round(length / spacing))
  const hooks = Math.max(1, Math.round(length / span))
  return Array.from({ length: count + 1 }, (_, i): Point => {
    const t = i / count
    const local = (t * hooks) % 1
    return [
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t - sag * 4 * local * (1 - local),
      from[2] + (to[2] - from[2]) * t,
    ]
  })
}

function decorateTree({ part, cylinder, oval, box }: Workshop) {
  cylinder(tree.x, 0.09, tree.z, 0.24, 0.18, '#a8322b', 0.27)
  cylinder(tree.x, 0.28, tree.z, 0.06, 0.24, '#6b4429')
  tiers.forEach(([base, radius, height], i) =>
    part(new T.ConeGeometry(radius, height, 9), i % 2 ? '#378f59' : '#2c7a4c',
      new T.Matrix4().makeRotationY(i * 0.35).setPosition(tree.x, base + height / 2, tree.z)))
  const baubles = ['#d8433b', '#e8b23a', '#3f7fd0', '#dfe6ee']
  tiers.forEach(([base, radius, height], i) => {
    const count = 7 - i
    for (let j = 0; j < count; j++) {
      const a = (j / count) * Math.PI * 2 + i * 0.9
      const y = base + height * 0.18
      const r = radius * 0.86
      const size = 0.05 - i * 0.006
      oval(tree.x + Math.cos(a) * r, y, tree.z + Math.sin(a) * r, size, size, size, baubles[(i + j) % baubles.length])
    }
  })
  const star = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5
    const r = i % 2 ? 0.05 : 0.12
    if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    else star.moveTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  const crownStar = new T.ExtrudeGeometry(star, { depth: 0.03, bevelEnabled: false }).translate(0, 0, -0.015)
  part(crownStar, '#ffd34d', new T.Matrix4().makeRotationY(Math.PI / 2).setPosition(tree.x, crown + 0.1, tree.z))
  // Wrapped boxes stay inside the tree's solid and clear of the patio doorway.
  const gifts: [number, number, number, number, number, string, string][] = [
    [15.36, -14.16, 0.3, 0.22, 0.28, '#c8382f', '#f4d35e'],
    [16.08, -14.08, 0.28, 0.2, 0.3, '#2f6fb4', '#f1f1f1'],
    [16.25, -14.42, 0.22, 0.3, 0.22, '#3a9a5b', '#e2463f'],
    [15.32, -14.56, 0.24, 0.18, 0.24, '#f2c14e', '#c8382f'],
  ]
  for (const [x, z, w, h, d, paper, ribbon] of gifts) {
    box(x, h / 2, z, w, h, d, paper)
    box(x, h / 2, z, w + 0.006, h + 0.006, 0.04, ribbon, 0, 0, false)
    box(x, h / 2, z, 0.04, h + 0.006, d + 0.006, ribbon, 0, 0, false)
  }
}

// The interactive present lifts and tips its lid open.
function giftBox(scene: T.Scene) {
  const paper = new T.MeshStandardMaterial({ color: '#e8b23a', roughness: 0.7 })
  const ribbon = new T.MeshStandardMaterial({ color: '#c8382f', roughness: 0.6 })
  const { size, height } = present
  const group = new T.Group()
  group.position.set(present.x, 0, present.z)
  const body = new T.Mesh(new T.BoxGeometry(size, height - 0.05, size), paper)
  body.position.y = (height - 0.05) / 2
  const lid = new T.Group()
  lid.position.set(0, height - 0.05, -size / 2)
  const cover = new T.Mesh(new T.BoxGeometry(size + 0.02, 0.06, size + 0.02), paper)
  cover.position.set(0, 0.03, size / 2)
  const band = new T.Mesh(new T.BoxGeometry(0.05, 0.065, size + 0.025), ribbon)
  band.position.copy(cover.position)
  const bow = new T.Mesh(new T.TorusGeometry(0.045, 0.016, 6, 12), ribbon)
  bow.position.set(0, 0.08, size / 2)
  lid.add(cover, band, bow)
  const glow = new T.Mesh(new T.SphereGeometry(0.07, 12, 8), new T.MeshBasicMaterial({ color: '#7dffb0', toneMapped: false }))
  glow.position.y = height * 0.6
  glow.visible = false
  group.add(body, lid, glow)
  for (const mesh of [body, cover]) mesh.castShadow = mesh.receiveShadow = true
  scene.add(group)
  return (progress: number, time: number) => {
    lid.rotation.x = -progress * 1.9
    lid.position.y = height - 0.05 + progress * 0.04
    glow.visible = progress > 0.15
    glow.position.y = height * 0.6 + progress * 0.22 + Math.sin(time * 2.4) * 0.02 * progress
    glow.scale.setScalar(0.6 + 0.4 * progress)
  }
}

function lights(scene: T.Scene, { wire }: Workshop) {
  const l = 16.7 - 0.34, r = wing.east + 0.34, front = deckStart + 0.36
  const strings: { points: Point[]; size: number; cable: boolean }[] = [
    { points: strand([-3.3, 2.66, 4.24], [3.3, 2.66, 4.24], 0.22), size: 0.028, cable: true },
    { points: strand([3.3, 2.94, -1.2], [18.9, 2.94, -1.2], 0.25), size: 0.03, cable: true },
    { points: strand([wing.west - 0.39, 2.82, 1.28], [wing.east + 0.39, 2.82, 1.28], 0.25), size: 0.03, cable: true },
    { points: strand([l, 6.15, front + 0.05], [r, 6.15, front + 0.05], 0.3, 1.3, 0.11), size: 0.034, cable: true },
  ]
  const spiral: Point[] = Array.from({ length: 72 }, (_, i) => {
    const t = i / 71
    const y = 0.42 + t * (crown - 0.5)
    const a = t * Math.PI * 2 * 5.5
    const r = envelope(y) + 0.02
    return [tree.x + Math.cos(a) * r, y, tree.z + Math.sin(a) * r]
  })
  strings.push({ points: spiral, size: 0.02, cable: false })
  for (const { points, cable } of strings) if (cable) wire(points, 0.006, '#2b3a2c', points.length * 2, 4)

  const count = strings.reduce((n, s) => n + s.points.length, 0)
  const bulbs = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial({ toneMapped: false }), count)
  const matrix = new T.Matrix4()
  const base: T.Color[] = []
  let i = 0
  for (const { points, size } of strings)
    for (const [x, y, z] of points) {
      matrix.makeScale(size, size * 1.25, size).setPosition(x, y - size * 0.6, z)
      bulbs.setMatrixAt(i, matrix)
      base.push(new T.Color(bulbColors[i % bulbColors.length]))
      bulbs.setColorAt(i, base[i])
      i++
    }
  bulbs.computeBoundingSphere()
  scene.add(bulbs)
  const color = new T.Color()
  return (time: number) => {
    for (let j = 0; j < count; j++) {
      const level = 0.62 + 0.38 * Math.sin(time * (1.3 + (j % 7) * 0.23) + j * 2.17)
      bulbs.setColorAt(j, color.copy(base[j]).multiplyScalar(level))
    }
    bulbs.instanceColor!.needsUpdate = true
  }
}

// Repeat the roof raised a few centimetres in white, so only its upper faces show.
function roofSnow(shop: Workshop) {
  const lift = new T.Matrix4().makeTranslation(0, 0.04, 0)
  roofline({
    part: (geometry: T.BufferGeometry, _color: string, matrix: T.Matrix4) =>
      shop.part(geometry, snow, lift.clone().multiply(matrix), 'hollow'),
    box: (x: number, y: number, z: number, w: number, h: number, d: number, _color: string, roll = 0, pitch = 0) =>
      shop.box(x, y + 0.04, z, w + 0.03, h, d + 0.03, snow, roll, pitch, false),
  })
  // The garage roof is two tilted slabs built in `facade`.
  for (const s of [-1, 1]) shop.box(s * 1.841, 4.461, -0.8, 4.44, 0.174, 10.9, snow, -s * 0.566, 0, false)
}

// A patchy white sheet over each lawn decal. Paths and drives sit above it and stay clear.
export function snowCover(w: number, d: number) {
  let seed = Math.round(w * 977 + d * 31)
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const width = 512, height = Math.round((512 * d) / w)
  const alpha = new Float32Array(width * height).fill(0.92)
  for (let i = 0; i < 360; i++) {
    const cx = random() * width, cy = random() * height
    const rx = 2 + random() * 11, ry = 1.5 + random() * 6, cut = 0.25 + random() * 0.5
    for (let y = Math.max(0, Math.floor(cy - rx)); y < Math.min(height, cy + rx); y++)
      for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(width, cx + rx); x++)
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1) alpha[y * width + x] *= 1 - cut
  }
  const pixels = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const edge = Math.min(1, Math.min(x, y, width - 1 - x, height - 1 - y) / 20)
      pixels.set([245, 249, 255, Math.round(255 * alpha[y * width + x] * edge)], (y * width + x) * 4)
    }
  const map = new T.DataTexture(pixels, width, height)
  map.colorSpace = T.SRGBColorSpace
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

function blanket(scene: T.Scene, x: number, z: number, w: number, d: number) {
  const map = snowCover(w, d)
  const sheet = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshStandardMaterial({
    map, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetUnits: -2,
  }))
  sheet.rotation.x = -Math.PI / 2
  sheet.position.set(x, -0.006, z)
  sheet.receiveShadow = true
  scene.add(sheet)
}

// Flakes wrap around each camera, so one small volume follows every view.
// Covered spaces discard their flakes, so snow shows through windows but never indoors.
const covered = [
  [-3.45, -1, -5.85, 3.45, 3.6, 4.25],
  [3.3, -1, -15.95, 26.5, 9.2, -1.15],
  [wing.west - 0.45, -1, -1.2, wing.east + 0.45, 3.6, 1.3],
]
function snowfall(scene: T.Scene) {
  const count = 5200
  const seeds = new Float32Array(count * 3)
  let seed = 7
  for (let i = 0; i < seeds.length; i++) seeds[i] = (seed = (seed * 16807) % 2147483647) / 2147483647
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(seeds, 3))
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      time: { value: 0 },
      volume: { value: new T.Vector3(36, 14, 36) },
      low: { value: covered.map(([x, y, z]) => new T.Vector3(x, y, z)) },
      high: { value: covered.map(([, , , x, y, z]) => new T.Vector3(x, y, z)) },
    },
    vertexShader: `
      uniform float time;
      uniform vec3 volume, low[${covered.length}], high[${covered.length}];
      varying float hidden;
      void main() {
        vec3 p = position * volume;
        p.y -= time * 0.85;
        p.x += sin(time * 0.7 + position.z * 40.) * 0.35;
        p.z += cos(time * 0.6 + position.x * 40.) * 0.35;
        vec3 origin = cameraPosition - volume * 0.5;
        p = origin + mod(p - origin, volume);
        hidden = 0.;
        for (int i = 0; i < ${covered.length}; i++)
          if (all(greaterThan(p, low[i])) && all(lessThan(p, high[i]))) hidden = 1.;
        vec4 view = viewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp(48. / -view.z, 1.5, 5.);
      }`,
    fragmentShader: `
      varying float hidden;
      void main() {
        vec2 c = gl_PointCoord - .5;
        if (hidden > .5 || dot(c, c) > .25) discard;
        gl_FragColor = vec4(1., 1., 1., .85);
      }`,
  })
  const flakes = new T.Points(geometry, material)
  flakes.frustumCulled = false
  scene.add(flakes)
  return (time: number) => { material.uniforms.time.value = time }
}

export function christmas(scene: T.Scene, shop: Workshop, gift: Present) {
  decorateTree(shop)
  roofSnow(shop)
  blanket(scene, 11, 2.1, 32, 15)
  blanket(scene, 11, -18.2, 32, 25.6)
  const lid = giftBox(scene)
  const twinkle = lights(scene, shop)
  const fall = snowfall(scene)
  return (time: number, reduced: boolean) => {
    const still = reduced ? 0 : time
    twinkle(still)
    fall(still)
    lid(gift.progress, still)
  }
}
