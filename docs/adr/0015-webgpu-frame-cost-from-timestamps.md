# 15. WebGPU frame cost from timestamp queries

Status: accepted. Supersedes the WebGPU frame cost in [ADR 13](0013-telemetry-contract.md). [ADR 3](0003-frame-cost.md) still defines frame cost on WebGL2.

## Context

ADR 13 ends a WebGPU frame's cost when `onSubmittedWorkDone()` resolves. On the RTX 3060 that promise resolves a frame or more late, because it waits for all submitted work, the canvas present included. The #16 spike read p95 costs of 20 to 60 ms while it held 60 FPS with no dropped frames. The measure was unusable.

WebGPU can't block like `gl.finish()`, so a frame's CPU and GPU work can't be timed back to back.

## Decision

- `tests/gpu-time.mjs` requests `timestamp-query` on any adapter that offers it. Each sampling window stamps the start of its first render or compute pass and the end of every pass, and reads the span back after the sample.
- A WebGPU frame's cost is its animation frame callbacks' CPU time plus that GPU span.
- `tests/performance.mjs` reports the CPU and GPU p95 beside the cost, and `gpuTimed` counts the frames with a GPU span.
- A WebGPU scene with no GPU span has no valid frame cost.

## Consequences

- WebGPU cost reads high, never low. The CPU and GPU overlap on WebGPU, so the sum counts the overlap twice, and the GPU span includes idle gaps between passes.
- WebGPU and WebGL2 costs don't compare directly. The CPU and GPU p95 compare more closely. At equal load on the RTX 3060, the spike's WebGPU frames take 5.0 to 6.3 ms of CPU and 4.1 to 6.3 ms of GPU at p95, against a WebGL2 cost of 4.6 to 6.4 ms.
- Chrome may coarsen timestamps unless its unsafe APIs are on. That limits the GPU span's precision, not its use.
