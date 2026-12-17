import { readFileSync, readdirSync, statSync } from 'node:fs'

// Draw calls, triangles and bytes don't depend on GPU speed, so they gate every run.
// Frame time gates only on a real GPU with ENFORCE_FPS=1, because SwiftShader is not a GPU.
// `frameExceptions` lists known misses, each with its issue. The list may only shrink.
// A scene holds 60 FPS when its p95 frame cost and its average frame rate both meet their targets.
// A listed scene must come off the list once both reach their clear lines, past the targets, so a borderline scene can't flap.
// The season-off sample gates. Other seasons in `test-results/performance-<season>.json` are reported against the same budget.
const budget = JSON.parse(readFileSync('tests/budget.json', 'utf8')).performance
const failures = []
const reported = []
const throttled = (state) => !state || !state.mains || state.profile === 'power-saver'
const over = (label, value, limit, gate = true) => {
  if (value > limit) (gate ? failures : reported).push(`${label}: ${value} exceeds ${limit}`)
}

const main = readdirSync('dist/assets').find((name) => /^main-.*\.js$/.test(name))
over('main chunk bytes', statSync('dist/assets/' + main).size, budget.mainChunkBytes)

const runs = readdirSync('test-results').filter((name) => /^performance-.+\.json$/.test(name))
if (!runs.length) failures.push('no performance results')
for (const run of runs) check(JSON.parse(readFileSync('test-results/' + run, 'utf8')))
if (reported.length) console.warn('Over budget, reported only:\n- ' + reported.join('\n- '))
if (failures.length) {
  console.error('Performance budget failed:\n- ' + failures.join('\n- '))
  process.exit(1)
}

function check(result) {
  const software = /SwiftShader/.test(result.machine.gpu)
  const gate = result.season === 'off'
  over(`${result.season} load bytes`, result.load.bytes, budget.loadBytes, gate)
  const rows = []
  for (const [name, scene] of Object.entries(result.scenes)) {
    const limit = budget.scenes[name]
    if (!limit) failures.push(`${name}: no budget`)
    else {
      over(`${result.season} ${name} draws`, scene.draws, limit.draws, gate)
      over(`${result.season} ${name} triangles`, scene.triangles, limit.triangles, gate)
    }
    const fps = scene.p95Ms <= budget.frameTargetP95Ms && scene.fps >= budget.frameRateMin
    const clear = scene.p95Ms <= budget.frameClearP95Ms && scene.fps >= budget.frameRateClear
    const known = budget.frameExceptions[name]
    if (!software && process.env.ENFORCE_FPS && throttled(result.machine.power)) {
      failures.push(`${result.season}: frame times were measured on battery or in power-saver mode`)
      break
    }
    if (!software && process.env.ENFORCE_FPS) {
      if (!fps && !known) failures.push(`${result.season} ${name}: p95 ${scene.p95Ms} ms at ${scene.fps} FPS misses 60 FPS`)
      if (known && clear)
        failures.push(`${result.season} ${name}: holds 60 FPS, so remove it from frameExceptions`)
    }
    rows.push({ scene: name, ...scene, '60fps': software ? 'n/a' : fps ? 'yes' : 'no' })
  }
  console.log(`Season ${result.season} on ${result.machine.gpu}`)
  console.table(rows)
}
