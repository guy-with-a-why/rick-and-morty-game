import { spawnSync } from 'node:child_process'

// The dependency rules from ADR 12. Each crate may use only the game crates listed for it.
// Platform crates sit on top: they may use any crate, and no crate may use them.
// Only platform crates reach the browser or pick a rendering backend.
const allowed = {
  'garage-core': [],
  'garage-physics': ['garage-core'],
  'garage-render': ['garage-core'],
  'garage-audio': ['garage-core'],
  'garage-ui': ['garage-core'],
  'garage-world': ['garage-core', 'garage-physics', 'garage-render', 'garage-audio'],
  'garage-actors': ['garage-core', 'garage-physics', 'garage-render', 'garage-audio', 'garage-world'],
}
const platformOnly = ['wasm-bindgen', 'web-sys', 'js-sys', 'winit', 'bevy_winit']
const platformFeatures = ['webgl2', 'webgpu', 'bevy_winit']

const run = spawnSync('cargo', ['metadata', '--format-version', '1', '--no-deps'], { cwd: 'engine', encoding: 'utf8' })
if (run.status !== 0) throw new Error(run.stderr)
const failures = []
for (const pkg of JSON.parse(run.stdout).packages) {
  const platform = pkg.name.startsWith('garage-platform-')
  if (!platform && !allowed[pkg.name]) failures.push(`${pkg.name}: not in the crate table`)
  for (const dep of pkg.dependencies) {
    if (dep.name.startsWith('garage-platform-')) failures.push(`${pkg.name} depends on ${dep.name}`)
    if (platform || dep.name.startsWith('garage-platform-')) continue
    if (dep.name.startsWith('garage-') && !allowed[pkg.name]?.includes(dep.name))
      failures.push(`${pkg.name} may not depend on ${dep.name}`)
    if (platformOnly.includes(dep.name)) failures.push(`${pkg.name} may not depend on ${dep.name}`)
    for (const feature of dep.features.filter((name) => platformFeatures.includes(name)))
      failures.push(`${pkg.name} may not enable ${dep.name}/${feature}`)
  }
}
if (failures.length) {
  console.error('Crate rules failed:\n- ' + failures.join('\n- '))
  process.exit(1)
}
console.log('crates: every dependency follows the crate table')
