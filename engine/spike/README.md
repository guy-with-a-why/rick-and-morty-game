# The garage spike

The #16 spike: the garage shell in Bevy 0.20.1 on the web. It proves the hard parts and is not the port.

- The garage solids come from `src/layout.ts`. The spawn, look angles, walk speeds, jump and capsule match the TypeScript game.
- Toon shading uses the TypeScript game's 16-step ramp. The ink outline is the TypeScript game's depth edge, run as a fullscreen pass before tonemapping. The toon pass writes linear view depth to the alpha of the HDR target, because WebGL2 can't sample Bevy's depth prepass.
- `bevy_rapier3d` 0.37 moves the capsule with Rapier's kinematic character controller, autostep and ground snap as in `src/motion.ts`.
- Portal A on the garage's right wall shows the lab through a second camera that renders to a texture while A is on screen. Walking through either frame crosses to the other.
- Input comes from the page's `window` events, as in the TypeScript game, so the same harness drives both builds. The page never takes pointer lock.
- `?clutter=500` adds 500 spheres under the ceiling. The bench view then draws 156 calls and 387,183 triangles, against 157 and 387,203 in the TypeScript game. Each sphere has its own material unless `&paints=8` shares 8 among them, as the TypeScript game shares its paints. The counts stay the same.

The spike sits outside the gated workspace and its CI.

## Build and check

```sh
MANIFEST=engine/spike/Cargo.toml PAGE=../platform-web/web/index.html CARGO_TARGET_DIR=engine/target \
  node engine/build-web.mjs garage-spike webgl2 engine/spike/dist/webgl2
node engine/spike/check.mjs engine/spike/dist/webgl2
```

Build `webgpu` the same way into `engine/spike/dist/webgpu`.

## Measure on a GPU

Run each command on the same machine, on mains power, with `GPU=nvidia` and `ENFORCE_FPS` unset.

```sh
npm run build
ROUTE=spawn node tests/performance.mjs && cp test-results/performance-off.json test-results/ts.json
ROUTE=spawn QUERY='&clutter=500' node tests/performance.mjs engine/spike/dist/webgl2 && cp test-results/performance-off.json test-results/spike-webgl2.json
ROUTE=spawn QUERY='&clutter=500' node tests/performance.mjs engine/spike/dist/webgpu && cp test-results/performance-off.json test-results/spike-webgpu.json
node tests/latency.mjs
node tests/latency.mjs engine/spike/dist/webgl2
node tests/latency.mjs engine/spike/dist/webgpu
node engine/spike/check.mjs engine/spike/dist/webgpu
```

The WebGPU runs need Chrome to expose WebGPU on that GPU. Add `--enable-unsafe-webgpu` to the launch flags in `tests/chrome.mjs` if it doesn't.
