import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

// Runs the workspace tests under `cargo llvm-cov` and gates line coverage crate by crate.
// Code compiled only for wasm32 never runs natively, so it is not counted.
const report = 'target/llvm-cov.json'
const run = spawnSync('cargo', ['llvm-cov', '--workspace', '--json', '--summary-only', '--output-path', report],
  { cwd: 'engine', stdio: 'inherit' })
if (run.status !== 0) process.exit(run.status ?? 1)

const crates = new Map()
for (const file of JSON.parse(readFileSync('engine/' + report, 'utf8')).data[0].files) {
  const crate = file.filename.split('/engine/')[1].split('/')[0]
  const total = crates.get(crate) ?? { count: 0, covered: 0 }
  total.count += file.summary.lines.count
  total.covered += file.summary.lines.covered
  crates.set(crate, total)
}
const members = readFileSync('engine/Cargo.toml', 'utf8').match(/members = \[([^\]]*)\]/)[1].match(/"[^"]+"/g)
  .map((name) => name.slice(1, -1))
const floor = JSON.parse(readFileSync('tests/budget.json', 'utf8')).engine.coverageLines
const failures = []
const rows = members.map((crate) => {
  const total = crates.get(crate)
  const lines = total ? +((100 * total.covered) / total.count).toFixed(2) : 0
  if (lines < floor) failures.push(`${crate}: lines ${lines}% is below the ${floor}% floor`)
  return { crate, lines: total?.count ?? 0, covered: lines }
})
console.table(rows)
if (failures.length) {
  console.error('Engine coverage gate failed:\n- ' + failures.join('\n- '))
  process.exit(1)
}
