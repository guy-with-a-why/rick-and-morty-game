import type { Solid } from './layout'

type Vector = { x: number; y: number; z: number }

export const tree = { x: 15.8, z: -14.65, radius: 0.58 }
export const present = { x: 15.62, y: 0.14, z: -13.98, size: 0.36, height: 0.28 }
// One solid covers the tree, its presents and the clearance behind the stand.
export const christmasSolids: Solid[] = [[tree.x, 1.1, -14.62, 1.16, 2.2, 1.48, 'christmas tree']]

const reach = 1.75
const aim = 0.32
const openTime = 0.6

export class Present {
  open = false
  progress = 0

  // The player must stand near the present and look at it.
  targeted(eye: Vector, look: Vector) {
    const dx = present.x - eye.x, dy = present.y + present.height / 2 - eye.y, dz = present.z - eye.z
    const distance = Math.hypot(dx, dy, dz)
    if (distance > reach) return false
    const along = dx * look.x + dy * look.y + dz * look.z
    if (along <= 0) return false
    return Math.sqrt(Math.max(0, distance * distance - along * along)) < aim
  }

  hint(eye: Vector, look: Vector) {
    if (!this.targeted(eye, look) || this.progress !== Number(this.open)) return ''
    return this.open ? 'E   Close the present' : 'E   Open the present'
  }

  use(eye: Vector, look: Vector) {
    if (!this.targeted(eye, look)) return false
    this.open = !this.open
    return true
  }

  step(dt: number) {
    const target = Number(this.open)
    const change = dt / openTime
    this.progress = this.progress < target ? Math.min(target, this.progress + change) : Math.max(target, this.progress - change)
  }
}
