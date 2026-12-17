# 9. Gameplay suites on parallel GPU runners

Status: accepted. Supersedes [ADR 8](0008-lean-ci-on-hosted-runners.md). CI runs the gates in [ADR 1](0001-ci-quality-gates.md).

## Context

ADR 8 took every GPU job out of CI. The gameplay suites then run only before a release, so a broken start, walk or portal can sit on `main` until the next tag.

The old GPU jobs were already one job per suite, but the laptop had one runner, so they ran in series. The last green run spent 12.5 minutes on it: residence 165 s, underground 128 s, browser 96 s, audio 36 s, loading 34 s, mobile 34 s and two frame time jobs of 87 s and 88 s.

ADR 8 traced most red runs to frame time noise, battery power and a flaky test. Run 50122415613 added another cause. The laptop lost its GPU, Chrome fell back to SwiftShader without an error, and every suite timed out (#83).

## Decision

- The six gameplay suites run on every push to `main` and every tag, in their own workflow, one job per suite.
- The laptop runs three runner instances labelled `gpu`, so three suites run at a time. On an idle laptop the slowest three take about three minutes, so the workflow finishes within ten minutes of a push.
- Frame times stay out of CI. Three suites share one GPU, so a frame time sampled beside them is noise. `npm run test:perf` with `ENFORCE_FPS=1` runs alone on a GPU before a release is tagged.
- A suite run with `GPU` set stops at once when Chrome reports SwiftShader.
- The hosted gates from ADR 8 stay in their own workflow and never wait on the laptop. A new push cancels the GPU jobs still waiting for the last one.
- The GPU workflow never runs for pull requests, so a fork can't reach the laptop.
- A release is tagged only from a commit whose GPU workflow passed.

## Consequences

- A gameplay regression shows within ten minutes of a push while the laptop is on.
- While the laptop is off, the hosted gates still finish and the GPU workflow waits in the queue. A cloud session sees the hosted gates but not the gameplay suites.
- Three Chrome instances and three builds share four cores, so each suite runs slower than alone. Fixed waits such as the 6 s in `tests/mobile.mjs` have less headroom.
- The runners run as the laptop's user and can read that user's files.
