# 10. Gameplay suites on pull requests

Status: accepted. Supersedes [ADR 9](0009-gameplay-suites-on-parallel-gpu-runners.md). CI runs the gates in [ADR 1](0001-ci-quality-gates.md).

## Context

ADR 9 runs the six gameplay suites on the laptop's GPU runners for every push to `main`. Commits go straight to `main`, so every commit costs six GPU jobs, and they wait in the queue whenever the laptop is off. The first run under ADR 9, 50141322003, found no runner and left all six jobs queued.

Pull requests start once the project is in a good state. Until then a push to `main` has no review to hold up.

## Decision

- The GPU workflow runs for pull requests from branches of this repository, and by hand through `workflow_dispatch`. Pushes and tags don't run it.
- A pull request from a fork never runs it. A fork can edit the workflow in its own pull request, so the repository requires approval before any outside contributor's workflow runs.
- Before a release is tagged, the GPU workflow runs by hand on the commit to be tagged and must pass.
- The rest of ADR 9 stands. Three runner instances share the laptop. Frame times stay out of CI and run alone before a release. A suite stops when Chrome reports SwiftShader. The hosted gates never wait on the laptop.

## Consequences

- While commits go straight to `main`, the gameplay suites run only at a release or by hand. A regression can sit on `main` until then.
- The laptop does no CI work for pushes.
- Once pull requests start, each one waits for the laptop.
