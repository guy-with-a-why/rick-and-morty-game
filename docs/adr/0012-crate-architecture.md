# 12. One crate per concern

Status: accepted.

## Context

The port replaces the TypeScript game, whose 140 modules share one scene graph and one loop. Any module can reach any other, so a change in one room can break another, and only a browser run shows it.

Bevy builds an app from plugins. A plugin in its own crate can only use what its manifest lists, so Cargo enforces the boundaries at compile time and each crate tests alone.

## Decision

The Cargo workspace lives in `engine/`. Each concern is one crate that exports one Bevy plugin.

| Crate | Owns | May use |
| --- | --- | --- |
| `garage-core` | Time, input, saves and the telemetry resource | Bevy only |
| `garage-physics` | Bodies, colliders and the character controller | `core` |
| `garage-render` | Toon shading, the ink outline and portal views | `core` |
| `garage-audio` | Sound cues and the soundscape | `core` |
| `garage-ui` | Menus, the HUD and accessibility | `core` |
| `garage-world` | Rooms loaded from data | `core`, `physics`, `render`, `audio` |
| `garage-actors` | Characters and their routines | `core`, `physics`, `render`, `audio`, `world` |
| `garage-platform-web` | The canvas, the backend choice and the telemetry bridge | Any crate |

- Crates in the same row of the stack talk through components, events and resources defined in `core`, never through each other.
- No crate depends on a `garage-platform-*` crate. A native build adds its own platform crate beside `platform-web`.
- Only platform crates use `wasm-bindgen`, `web-sys`, `js-sys` or `winit`, and only they enable Bevy's `webgl2`, `webgpu` or `bevy_winit` features. Every other crate builds and tests natively.
- A new crate needs a row in this table and in `tests/crates.mjs` before it builds.
- Every crate keeps at least the line coverage floor in `tests/budget.json`, counted crate by crate.

`tests/crates.mjs` checks these rules from `cargo metadata` on every push.

## Consequences

- A rule break fails CI before review, not in a browser run.
- `core` grows with every shared type. It holds data and small systems only, so the crates above it stay independent.
- Code compiled only for `wasm32` in a platform crate runs in the browser suites, not in the coverage gate.
