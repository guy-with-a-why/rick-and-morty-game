# Performance baseline

The rewrite must beat these numbers. They come from `tests/performance.mjs` on commit `e8f3077`, at seed 42, 1920×1080 and DPR 1. The sample walks the full route.

Machine: Intel Core i7-11370H, headless Chrome 160 through ANGLE on OpenGL ES. Headless Chrome caps `requestAnimationFrame` at 60 Hz, so 16.7 ms is the floor.

These frame times are intervals between frames, measured under [ADR 1](adr/0001-ci-quality-gates.md). [ADR 3](adr/0003-frame-cost.md) now gates on p95 frame cost at or under 16.7 ms and an average of at least 57 FPS.

## Load

| Metric | Value |
| --- | --- |
| Bytes | 28.3 MB over 53 requests |
| Main chunk | 5.7 MB, of which 4.1 MB is Rapier's WASM in base64 |
| JS heap after load | 290 MB |
| To menu, RTX 3060 | 21.5 s, including the fixed 6 s splash |
| To menu, Iris Xe | 57.0 s |

## Frames

p95 and p99 in milliseconds. Draws and triangles are per frame.

| Scene | Draws | Triangles | RTX 3060 p95 | RTX 3060 p99 | Iris Xe p95 | Iris Xe p99 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| bench | 174 | 393k | 16.8 | 16.8 | 16.8 | 233.4 |
| house | 871 | 1,685k | 16.8 | 16.8 | **50.0** | 66.7 |
| driveway | 136 | 436k | 16.8 | 16.8 | 16.8 | 16.8 |
| street | 101 | 313k | 16.8 | 16.8 | 16.8 | 16.8 |
| linked | 1,091 | 2,251k | **33.3** | 33.4 | **66.6** | 83.3 |
| kitchen | 378 | 987k | 16.7 | 16.8 | **233.3** | 316.8 |
| stairs | 433 | 939k | 16.8 | 16.8 | **33.4** | 200.1 |
| landing | 383 | 1,003k | 16.7 | 16.8 | **33.4** | 266.6 |
| balcony-glass | 137 | 385k | 16.8 | 16.8 | 16.8 | 166.7 |

Bold marks a miss against the 60 FPS target. The RTX 3060 misses in one scene and the Iris Xe misses in five. On the Iris Xe, `bench`, `kitchen`, `stairs`, `landing` and `balcony-glass` stall past 160 ms at p99.

A mid-range Android phone has not been measured.
