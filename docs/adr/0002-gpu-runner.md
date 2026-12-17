# 2. Self-hosted GPU runner

Status: accepted. Supersedes the first consequence of [ADR 1](0001-ci-quality-gates.md).

## Context

ADR 1 left frame time and the gameplay suites out of CI because GitHub-hosted runners have no GPU. The 60 FPS target needs a real GPU to measure.

## Decision

A laptop with an RTX 3060 runs a self-hosted runner labelled `gpu`. On every push to `main` it runs the gameplay suites and the full performance route at 1080p, with `ENFORCE_FPS=1`.

- The job never runs for pull requests. Fork pull request workflows need maintainer approval, so a fork can't reach the runner by editing the workflow.
- Scenes that miss 60 FPS today are listed in `frameExceptions` in `tests/budget.json`, each with its issue. A new miss fails the run. A listed scene that holds 60 FPS also fails the run until it's removed, so the list only shrinks.

## Consequences

- The job waits in the queue while the laptop is off or asleep.
- Frame times are noisy while the laptop does other GPU work.
- The runner runs as the laptop's user and can read that user's files.
