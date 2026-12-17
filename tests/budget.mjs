import { readFileSync, readdirSync, statSync } from 'node:fs'

// Draw calls, triangles and bytes don't depend on GPU speed, so they gate every run.
// Frame time gates only on a real GPU with ENFORCE_FPS=1, because SwiftShader is not a GPU.
// `frameExceptions` lists known misses, each with its issue. The list may only shrink.
const budget = JSON.parse(readFileSync('tests/budget.json', 'utf8')).performance
const result = JSON.parse(readFileSync('test-results/performance.json', 'utf8'))
const software = /SwiftShader/.test(result.machine.gpu)
const failures = []
const over = (label, value, limit) => {
  if (value > limit) failures.push(`${label}: ${value} exceeds ${limit}`)
}

const main = readdirSync('dist/assets').find((name) => /^main-.*\.js$/.test(name))
over('main chunk bytes', statSync('dist/assets/' + main).size, budget.mainChunkBytes)
over('load bytes', result.load.bytes, budget.loadBytes)

const rows = []
for (const [name, scene] of Object.entries(result.scenes)) {
  const limit = budget.scenes[name]
  if (!limit) failures.push(`${name}: no budget`)
  else {
    over(`${name} draws`, scene.draws, limit.draws)
    over(`${name} triangles`, scene.triangles, limit.triangles)
  }
  const fps = scene.p95Ms <= budget.frameTargetP95Ms
  const known = budget.frameExceptions[name]
  if (!software && process.env.ENFORCE_FPS) {
    if (!fps && !known) failures.push(`${name}: p95 ${scene.p95Ms} ms misses 60 FPS`)
    if (fps && known) failures.push(`${name}: holds 60 FPS, so remove it from frameExceptions`)
  }
  rows.push({ scene: name, ...scene, '60fps': software ? 'n/a' : fps ? 'yes' : 'no' })
}
console.table(rows)
console.log(`GPU: ${result.machine.gpu}`)
if (failures.length) {
  console.error('Performance budget failed:\n- ' + failures.join('\n- '))
  process.exit(1)
}
