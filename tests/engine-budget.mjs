import { existsSync, readFileSync, statSync } from 'node:fs'

// The WASM build's size budget, and the M1 load, draw and triangle budget sampled from its spawn views.
// Usage: node tests/engine-budget.mjs webgl2|webgpu, after `node engine/build-web.mjs` for that backend.
// The draw sample is optional, because only WebGL2 renders on SwiftShader.
const backend = process.argv[2] || 'webgl2'
const budget = JSON.parse(readFileSync('tests/budget.json', 'utf8'))
const failures = []
const over = (label, value, limit) => {
  console.log(`${label}: ${value} of ${limit}`)
  if (value > limit) failures.push(`${label}: ${value} exceeds ${limit}`)
}
over(`${backend} WASM bytes`, statSync(`engine/dist/${backend}/garage_bg.wasm`).size, budget.engine.wasmBytes[backend])
const sample = 'test-results/performance-off.json'
if (existsSync(sample)) {
  const result = JSON.parse(readFileSync(sample, 'utf8'))
  over('load bytes', result.load.bytes, budget.performance.loadBytes)
  for (const [name, scene] of Object.entries(result.scenes)) {
    over(`${name} draws`, scene.draws, budget.performance.scenes[name].draws)
    over(`${name} triangles`, scene.triangles, budget.performance.scenes[name].triangles)
  }
}
if (failures.length) {
  console.error('Engine budget failed:\n- ' + failures.join('\n- '))
  process.exit(1)
}
