import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { cell } from './cells'

export const sheet = 4096
const gutter = 4
const largest = 1024
// Texels per metre. Decals keep their painted resolution up to this density.
const density = 2048

type Size = { w: number; h: number }
export type Placement = { atlas: number; x: number; y: number }
type Drawable = CanvasImageSource & { width: number; height: number }
type Canvas = { width: number; height: number; getContext(kind: '2d'): CanvasRenderingContext2D | null }

// Shelf packing, tallest first. Each tile keeps a gutter of repeated edge texels against mipmap bleed.
export function pack(tiles: Size[], size = sheet) {
  const order = tiles.map((_, i) => i).sort((a, b) => tiles[b].h - tiles[a].h)
  const places: Placement[] = new Array(tiles.length)
  const heights: number[] = [0]
  let atlas = 0, x = 0, y = 0, shelf = 0
  for (const i of order) {
    const w = tiles[i].w + 2 * gutter, h = tiles[i].h + 2 * gutter
    if (x + w > size) {
      x = 0
      y += shelf
      shelf = 0
    }
    if (y + h > size) {
      heights.push(0)
      atlas++
      x = y = shelf = 0
    }
    places[i] = { atlas, x: x + gutter, y: y + gutter }
    x += w
    shelf = Math.max(shelf, h)
    heights[atlas] = Math.max(heights[atlas], y + shelf)
  }
  return { places, heights: heights.map(h => 2 ** Math.ceil(Math.log2(Math.max(h, 1)))) }
}

// Only an untouched decal on a static, unrepeated sRGB image can share an atlas.
export function batchable(mesh: T.Mesh, scene: T.Object3D) {
  const m = mesh.material as T.MeshStandardMaterial
  const map = m.map
  const image = map?.image as Partial<Drawable> & { data?: unknown } | undefined
  return mesh.parent === scene && mesh.visible && mesh.renderOrder === 0 && !mesh.castShadow &&
    !!map && !!image && typeof image.width === 'number' && !('data' in image) &&
    image.width! > 0 && image.height! > 0 && image.width! <= largest && image.height! <= largest &&
    map.minFilter === T.LinearMipmapLinearFilter && map.magFilter === T.LinearFilter &&
    m.depthTest && !m.polygonOffset && m.visible &&
    !m.emissiveMap && m.emissive.getHex() === 0 && m.color.getHex() === 0xffffff && m.opacity === 1 &&
    m.blending === T.NormalBlending && m.alphaTest === 0 && m.side === T.FrontSide &&
    map.wrapS === T.ClampToEdgeWrapping && map.wrapT === T.ClampToEdgeWrapping &&
    map.colorSpace === T.SRGBColorSpace && map.repeat.x === 1 && map.repeat.y === 1 &&
    map.offset.x === 0 && map.offset.y === 0 && map.rotation === 0
}

// The tile size that keeps the decal's painted detail, capped at `density` on its denser axis.
export function tileSize(image: Size, plane: Size): Size {
  const scale = Math.min(1, Math.max((density * plane.w) / image.w, (density * plane.h) / image.h))
  return { w: Math.max(1, Math.round(image.w * scale)), h: Math.max(1, Math.round(image.h * scale)) }
}

// Atlas coordinates for a plane UV. The atlas canvas runs top-down and uploads flipped, like the source canvases.
export function atlasUv(u: number, v: number, place: Placement, tile: Size, atlas: Size, flipY: boolean) {
  const row = flipY ? 1 - v : v
  return [(place.x + u * tile.w) / atlas.w, 1 - (place.y + row * tile.h) / atlas.h]
}

function paint(c: CanvasRenderingContext2D, image: Drawable, { x, y }: Placement, { w, h }: Size) {
  const { width: iw, height: ih } = image
  c.drawImage(image, x, y, w, h)
  c.drawImage(image, 0, 0, 1, ih, x - gutter, y, gutter, h)
  c.drawImage(image, iw - 1, 0, 1, ih, x + w, y, gutter, h)
  c.drawImage(image, 0, 0, iw, 1, x, y - gutter, w, gutter)
  c.drawImage(image, 0, ih - 1, iw, 1, x, y + h, w, gutter)
}

const scale = new T.Vector3()
const center = new T.Vector3()
const span = new T.Vector3()

// Merge static decals into atlas batches per cell. Returns the number of decals merged.
export function batchDecals(
  scene: T.Scene,
  decals: T.Mesh[],
  shade: (material: T.MeshStandardMaterial) => T.MeshStandardMaterial,
  canvas: (w: number, h: number) => Canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }),
) {
  scene.updateMatrixWorld(true)
  const chosen = decals.filter(d => batchable(d, scene))
  if (!chosen.length) return 0
  const tiles = chosen.map(d => {
    const { width, height } = (d.geometry as T.PlaneGeometry).parameters
    d.matrixWorld.decompose(center, new T.Quaternion(), scale)
    const image = (d.material as T.MeshStandardMaterial).map!.image as Drawable
    return tileSize({ w: image.width, h: image.height }, { w: width * Math.abs(scale.x), h: height * Math.abs(scale.y) })
  })
  const { places, heights } = pack(tiles)
  const atlases = heights.map(h => {
    const surface = canvas(sheet, h)
    const context = surface.getContext('2d')!
    context.imageSmoothingQuality = 'high'
    return { size: { w: sheet, h }, surface, context }
  })
  const groups = new Map<string, { geometries: T.BufferGeometry[]; atlas: number; transparent: boolean; depthWrite: boolean }>()
  chosen.forEach((d, i) => {
    const material = d.material as T.MeshStandardMaterial
    const map = material.map!
    const atlas = atlases[places[i].atlas]
    paint(atlas.context, map.image as Drawable, places[i], tiles[i])
    const g = d.geometry.clone().applyMatrix4(d.matrixWorld)
    const uv = g.getAttribute('uv')
    for (let k = 0; k < uv.count; k++) {
      const [u, v] = atlasUv(uv.getX(k), uv.getY(k), places[i], tiles[i], atlas.size, map.flipY)
      uv.setXY(k, u, v)
    }
    g.computeBoundingBox()
    g.boundingBox!.getCenter(center)
    g.boundingBox!.getSize(span)
    const key = [places[i].atlas, material.transparent, material.depthWrite, cell(center, span)].join('|')
    let group = groups.get(key)
    if (!group) groups.set(key, group = { geometries: [], atlas: places[i].atlas, transparent: material.transparent, depthWrite: material.depthWrite })
    group.geometries.push(g)
    d.removeFromParent()
    d.geometry.dispose()
    material.dispose()
  })
  const maps = atlases.map(({ surface }) => {
    const map = new T.CanvasTexture(surface as unknown as HTMLCanvasElement)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 8
    return map
  })
  const materials = new Map<string, T.MeshStandardMaterial>()
  for (const { geometries, atlas, transparent, depthWrite } of groups.values()) {
    const style = [atlas, transparent, depthWrite].join('|')
    let material = materials.get(style)
    if (!material) materials.set(style, material = shade(new T.MeshStandardMaterial({ map: maps[atlas], transparent, depthWrite, roughness: 0.92 })))
    const batch = new T.Mesh(mergeGeometries(geometries), material)
    batch.receiveShadow = true
    scene.add(batch)
  }
  return chosen.length
}
