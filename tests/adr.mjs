import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'

// ADRs are additive. Once committed, an ADR is never modified, renamed or deleted; a later ADR supersedes it.
// Numbers run from 1 with no gaps, so every decision has one place in the sequence.
const git = (...args) => {
  const run = spawnSync('git', args, { encoding: 'utf8' })
  if (run.status !== 0) throw new Error(run.stderr)
  return run.stdout.trim()
}
if (git('rev-parse', '--is-shallow-repository') === 'true') throw new Error('ADR check needs the full history')

const failures = []
const changed = git('log', '--format=%h', '--name-status', '--diff-filter=MDRT', '--', 'docs/adr')
if (changed) failures.push('Committed ADRs were changed:\n' + changed)

const numbers = readdirSync('docs/adr').filter((name) => name.endsWith('.md')).map((name) => Number(name.slice(0, 4))).sort((a, b) => a - b)
numbers.forEach((number, i) => {
  if (number !== i + 1) failures.push(`ADR numbers must run from 1 without gaps, found ${numbers.join(', ')}`)
})

if (failures.length) {
  console.error([...new Set(failures)].join('\n'))
  process.exit(1)
}
console.log(`adr: ${numbers.length} ADRs, none changed after commit`)
