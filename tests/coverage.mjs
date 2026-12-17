import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Node reports only modules a test loads. Every other `src` module counts as uncovered lines.
// Branches and functions are known only for loaded modules, so they are reported and not gated.
const lcov = 'coverage/lcov.info'
mkdirSync('coverage', { recursive: true })
const tests = readdirSync('tests').filter((name) => name.endsWith('.test.ts')).map((name) => join('tests', name))
const run = spawnSync(process.execPath, [
  '--import', 'tsx', '--test', '--experimental-test-coverage', '--test-coverage-include=src/**',
  '--test-reporter=spec', '--test-reporter-destination=stdout',
  '--test-reporter=lcov', `--test-reporter-destination=${lcov}`, ...tests,
], { stdio: 'inherit' })
if (run.status !== 0) process.exit(run.status ?? 1)

const files = new Map()
for (const record of readFileSync(lcov, 'utf8').split('end_of_record')) {
  const field = (key) => record.match(new RegExp(`^${key}:(.*)$`, 'm'))?.[1]
  if (!field('SF')) continue
  files.set(field('SF'), { lines: +field('LF'), hit: +field('LH'), branches: +field('BRF'), taken: +field('BRH'),
    functions: +field('FNF'), called: +field('FNH') })
}
const unloaded = readdirSync('src').filter((name) => name.endsWith('.ts')).map((name) => 'src/' + name)
  .filter((path) => !files.has(path))
let lines = 0, hit = 0, branches = 0, taken = 0, functions = 0, called = 0
for (const file of files.values()) {
  lines += file.lines; hit += file.hit; branches += file.branches; taken += file.taken
  functions += file.functions; called += file.called
}
for (const path of unloaded) lines += readFileSync(path, 'utf8').split('\n').length

const percent = (part, whole) => +(whole ? (100 * part) / whole : 100).toFixed(2)
const result = {
  lines: percent(hit, lines),
  branches: percent(taken, branches),
  functions: percent(called, functions),
  unloaded,
}
writeFileSync('coverage/summary.json', JSON.stringify(result, null, 2) + '\n')

const { coverage: floor } = JSON.parse(readFileSync('tests/budget.json', 'utf8'))
console.log(`\nLines across all src modules: ${result.lines}%`)
console.log(`Loaded modules only: branches ${result.branches}%, functions ${result.functions}%`)
console.log(`Modules no unit test loads: ${unloaded.length}`)
const failures = []
if (result.lines < floor.lines) failures.push(`lines ${result.lines}% is below the ${floor.lines}% floor`)
if (unloaded.length > floor.unloaded) failures.push(`${unloaded.length} modules have no unit test, above the limit of ${floor.unloaded}`)
if (failures.length) {
  console.error('Coverage gate failed:\n- ' + failures.join('\n- '))
  process.exit(1)
}
