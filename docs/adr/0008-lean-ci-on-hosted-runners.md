# 8. Lean CI on hosted runners

Status: accepted. Supersedes [ADR 2](0002-gpu-runner.md). CI runs the gates in [ADR 1](0001-ci-quality-gates.md).

## Context

The laptop GPU runner made each run wait 13 to 19 minutes, and caused six of the last seven red runs through noise, battery power and a flaky test. It also tied CI to one personal machine, so work started from a cloud session couldn't finish without it.

## Decision

CI runs only on GitHub-hosted runners, in three parallel jobs that finish within five minutes:

- Type check, `npm audit`, the ADR check and unit tests with the coverage floor.
- The smoke test on SwiftShader.
- The draw, triangle and byte budget from the spawn views on SwiftShader.

CodeQL runs alongside. The gameplay suites and frame times are not CI gates. Before a release is tagged, `npm run test:perf` with `ENFORCE_FPS=1` must pass on a machine with a GPU, and its numbers go in the release notes.

## Consequences

- Any session, local or cloud, can run every gate.
- A frame time regression outside the spawn views is caught at release, not on push.
- The 60 FPS target still binds every release, and the frame measure in ADR 3 and ADR 4 still applies.
