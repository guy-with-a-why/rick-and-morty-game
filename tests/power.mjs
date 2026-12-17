import { readFileSync, readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

// Frame times only mean something on mains power outside power-saver mode.
// Machines without a battery report `mains: true`.
export function power() {
  const root = '/sys/class/power_supply'
  let supplies = []
  try {
    supplies = readdirSync(root).map((name) => {
      const read = (key) => { try { return readFileSync(`${root}/${name}/${key}`, 'utf8').trim() } catch { return '' } }
      return { type: read('type'), online: read('online') }
    })
  } catch {}
  const battery = supplies.some((s) => s.type === 'Battery')
  const mains = !battery || supplies.some((s) => s.type !== 'Battery' && s.online === '1')
  const profile = spawnSync('powerprofilesctl', ['get'], { encoding: 'utf8' }).stdout?.trim() || 'unknown'
  return { mains, profile }
}
