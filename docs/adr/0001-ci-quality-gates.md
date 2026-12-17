# 1. CI quality gates

Status: accepted

## Context

Commits go straight to `main`, so CI is the only gate. GitHub-hosted runners have no GPU. Chrome falls back to SwiftShader, which renders the game at about 2.4 s a frame at 640×360 and takes about 40 s to reach the menu. The gameplay suites walk the house in real time and can't pass at that speed.

## Decision

Every push runs these on GitHub-hosted runners:

- Type check, `npm audit` at high severity and CodeQL.
- Unit tests with a coverage floor. Coverage counts every `src` module, including those no test loads.
- A smoke test that loads, enters and settles the game with no page or console errors.
- A performance budget on draw calls, triangles, load bytes and main chunk size, sampled from the spawn point. These counts don't depend on GPU speed.

Frame time and the gameplay suites need a GPU. They run on a machine with one, through `GPU=nvidia` or `GPU=integrated`. The frame time target is 60 FPS, measured as p95 at or under 17.5 ms in every sampled scene. That allows for vsync jitter and fails when more than 5% of frames miss a 60 Hz deadline. `ENFORCE_FPS=1` turns that target into a failure, and it must pass before a release is tagged.

Floors and budgets live in `tests/budget.json`. They only move towards better numbers.

## Consequences

- A frame time regression isn't caught on push until a GPU runner joins CI.
- The browser suites are black-box tests, so they carry over to the rewrite unchanged.
