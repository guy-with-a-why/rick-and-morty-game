# 11. Pause performance gates until the port

Status: accepted. Supersedes the frame time gate on releases in [ADR 1](0001-ci-quality-gates.md), [ADR 8](0008-lean-ci-on-hosted-runners.md) and [ADR 10](0010-gameplay-suites-on-pull-requests.md). [ADR 3](0003-frame-cost.md) and [ADR 4](0004-clear-known-misses-with-headroom.md) still define how frame cost is measured.

## Context

The Rust and Bevy port replaces the TypeScript game ([ADR 7](0007-pause-deploys-until-the-port.md)), and M3 is choosing its engine. Time spent tuning code that will be thrown away is time the port doesn't get.

Three performance issues are open on the TypeScript game: 60 FPS on Iris Xe (#77), the Christmas slowdown on Iris Xe (#78) and Christmas spawn views that flip between two triangle counts (#84). Under the current rules #84 alone blocks v0.1.0.

The spike in #16 measures the port against today's game. Today's numbers must stay measurable and must not slip.

## Decision

- Frame times no longer gate a release of the TypeScript game. `npm run test:perf` still runs alone on a GPU before a release and its numbers go in the release notes. A miss doesn't block the tag.
- The CI budget on draws, triangles, load bytes and main chunk size stays, sampled with the season off. It only moves towards better numbers. It guards the baseline the port is measured against.
- Seasonal samples are reported against the budget but don't fail it.
- No performance tuning on the TypeScript game. #77, #78 and #84 move to M6, where the port must meet them before cut-over.
- The 60 FPS target in ADR 3 binds the port.

## Consequences

- v0.1.0 can ship without #84 and without 60 FPS on Iris Xe.
- A frame time regression in the TypeScript game shows in the release notes but doesn't block a release.
- The port is measured against today's numbers, not better ones.
