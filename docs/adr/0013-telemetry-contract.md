# 13. A telemetry object for browser tests

Status: accepted. The browser suites stay black-box tests, as [ADR 1](0001-ci-quality-gates.md) requires.

## Context

The browser suites read game state by parsing the F3 panel text and count draws by wrapping `WebGL2RenderingContext`. A Bevy build has neither the panel nor, on WebGPU, a WebGL context. Text parsing also ties every suite to the panel's layout.

## Decision

Every build publishes `window.telemetry` from its first frame and updates it every frame it renders. Version 1 holds:

| Field | Value |
| --- | --- |
| `version` | `1` |
| `build` | `three` or `bevy` |
| `backend` | `webgl2` or `webgpu` |
| `state` | `menu` before the first Enter, then `active` or `paused` |
| `room` | `garage`, `lab` or `null` when no room is loaded |
| `position` | `[x, y, z]` of the character body in metres, y up |
| `look` | `[yaw, pitch]` in radians |
| `grounded` | `true` or `false`, or `null` when there is no character body |
| `portal.state` | `idle`, `waiting`, `preparing`, `open` or `closing` |
| `portal.target` | The wall a portal would open on, or `null` when the aim is blocked |
| `portal.pair` | `local`, `<from> → <to>` or `null` |
| `portal.trips` | Portal crossings since load |
| `frame.count` | Frames rendered since load |
| `frame.ms` | The interval the game measured for its last frame |
| `detail` | Optional build-specific state, such as art and house reports. Not part of the contract |

- Suites read this object, never the F3 panel. The panel renders the same object for people and its layout can change freely.
- A suite may read `detail` only to test a feature that exists in that build alone.
- A change to a field's meaning raises `version`.
- `tests/gpu-count.mjs` counts draws and triangles by wrapping both `WebGL2RenderingContext` and `GPURenderPassEncoder`. Triangles count triangle lists only. Indirect draws are counted apart because their counts live on the GPU.
- Frame cost ends at `gl.finish()` on WebGL2, as [ADR 3](0003-frame-cost.md) defines, and when `onSubmittedWorkDone()` resolves on WebGPU.

## Consequences

- One suite can judge the TypeScript build and any Bevy build, on either backend.
- The smoke test takes a build folder, so it runs unchanged against the WASM build.
- WebGPU frame cost includes the wait for the promise to resolve, so it reads slightly high, never low.
- Draws issued from render bundles are not counted. Neither build uses them today.
