import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Usage: node engine/build-web.mjs [package] [webgl2|webgpu] [out dir]
// Builds a release cdylib for wasm32, binds it with wasm-bindgen and shrinks it with wasm-opt.
// MANIFEST picks another Cargo manifest and PAGE the page beside it, such as the spike's.
const root = dirname(fileURLToPath(import.meta.url))
const [pkg = 'garage-platform-web', backend = 'webgl2', dir] = process.argv.slice(2)
const out = dir ? resolve(dir) : join(root, 'dist', backend)
const manifest = resolve(process.env.MANIFEST ?? join(root, 'Cargo.toml'))
const target = resolve(process.env.CARGO_TARGET_DIR ?? join(dirname(manifest), 'target'))
const run = (command, ...args) => {
  const result = spawnSync(command, args, { stdio: 'inherit', cwd: root, env: { ...process.env, CARGO_TARGET_DIR: target } })
  if (result.status !== 0) process.exit(result.status ?? 1)
}

run('cargo', 'build', '--release', '--locked', '--manifest-path', manifest, '--target', 'wasm32-unknown-unknown',
  '-p', pkg, '--no-default-features', '--features', backend)
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
run('wasm-bindgen', '--target', 'web', '--no-typescript', '--out-dir', out, '--out-name', 'garage',
  join(target, 'wasm32-unknown-unknown', 'release', pkg.replaceAll('-', '_') + '.wasm'))
const wasm = join(out, 'garage_bg.wasm')
run('wasm-opt', '-Oz', '--enable-bulk-memory', '--enable-nontrapping-float-to-int', '--enable-sign-ext',
  '--enable-mutable-globals', '--enable-reference-types', '--enable-multivalue', wasm, '-o', wasm)
copyFileSync(join(dirname(manifest), process.env.PAGE ?? 'platform-web/web/index.html'), join(out, 'index.html'))
