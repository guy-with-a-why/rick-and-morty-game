import type { Mixer } from './audio'
import { present, type Present } from './present'

type Sink = Pick<Mixer, 'loop' | 'cue'>
const lid = { x: present.x, y: present.y, z: present.z }

// Winter wind under the breeze, distant sleigh bells now and then, and bells from the present.
export class FestiveSound {
  private nextBells = 9
  private open = false

  constructor(private mix: Sink, private gift: Present, private random = Math.random) {}

  update(openAir: number, time: number) {
    const { mix, random } = this
    mix.loop('winter', 'winter', 0.05 * openAir)
    if (time > this.nextBells) {
      this.nextBells = time + 18 + random() * 22
      mix.cue('bells', 0.035 * openAir, 0.92 + random() * 0.16, undefined, random() * 1.6 - 0.8)
    }
    if (this.gift.open !== this.open) {
      this.open = this.gift.open
      mix.cue(this.open ? 'bells' : 'box', this.open ? 0.32 : 0.4, this.open ? 1.08 : 0.9, lid)
    }
  }
}
