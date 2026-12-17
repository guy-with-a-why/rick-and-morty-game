# 3. Gate 60 FPS on frame cost and frame rate

Status: accepted. Supersedes how [ADR 1](0001-ci-quality-gates.md) measures the 60 FPS target, and the removal rule for `frameExceptions` in [ADR 2](0002-gpu-runner.md).

## Context

ADR 1 measured the interval between frames, with Chrome capped at 60 Hz. Those intervals are whole vsync periods: 16.7, 33.3 or 50 ms. A frame that costs 11 ms but misses its vsync slot reads as 33.3 ms, so five unlucky frames in 90 failed a scene. On the RTX 3060, `house` costs about 10 ms a frame, yet it passed some runs and failed others. The same noise let `linked`, a known miss, pass once and fail the run for not being removed.

Running Chrome uncapped removes the rounding, but at 150 FPS and above Chrome stalls about one frame in 40 for around 100 ms while it drains its frame queue. That fails scenes that never miss a frame when capped.

## Decision

- `tests/performance.mjs` keeps the 60 Hz cap and times each frame's cost: from the start of its animation frame callbacks until `gl.finish()` returns. CPU and GPU work run back to back, so cost reads slightly high, never low.
- Each view warms up for one second, then samples 240 frames.
- A scene meets 60 FPS when its p95 frame cost is at or under 16.7 ms and its average frame rate, from the intervals, is at least 57 FPS. Cost catches slow frames. The average rate catches time spent outside the callbacks, such as compositing, without failing on a few missed vsync slots.
- A scene listed in `frameExceptions` must come off the list once its p95 is at or under 15 ms and its average rate is at least 59 FPS. Between those lines and the targets a listed scene neither fails nor clears.
- Frame times count only on mains power outside power-saver mode. Otherwise the budget fails the run.

## Consequences

- Frame cost leaves out compositing and presenting the canvas. On the RTX 3060 they cost well under a millisecond. On Iris Xe at 1080p they take up to half of each frame, which only the average rate shows.
- `gl.finish()` stops the CPU and GPU overlapping, so a scene that passes has headroom in play.
- Baselines measured as intervals, such as `docs/baseline.md`, don't compare directly with frame cost.
