# Working on The Garage

These rules hold for every session, local or cloud. Issues live on `guy-with-a-why/rick-and-morty-game`.

## Workflow
- Commit straight to `main`. No pull requests until the project is in a good state.
- One-line conventional commits that tell the project's story: the change, then its outcome. End AI commits with a `Co-Authored-By` trailer.
- Before pushing, run `npx tsc --noEmit`, `npm run coverage` and `npm run test:smoke` after `npm run build`. CI runs the same gates plus the spawn budget. The gameplay suites run on the GPU runners for pull requests and by hand before a release (ADR 10).
- File every bug or regression you find as an issue, even if you fix it.

## Quality
- The port must hold 60 FPS: p95 frame cost at or under 16.7 ms and at least 57 FPS in every scene of `npm run test:perf` (ADR 3).
- Until the port, the TypeScript game gets no performance tuning. Run `npm run test:perf` on a GPU before tagging a release and put its numbers in the release notes. A miss doesn't block the tag (ADR 11).
- Budgets and floors in `tests/budget.json` only move towards better numbers.
- The aim is a game that plays well in any browser on modest hardware.

## Code and docs
- Keep modules small and focused. Comments say only what the code can't: never history, alternatives or reasons for a change.
- Docs are short, declarative invariants.
- ADRs record only decisions that change the project's direction. A committed ADR is never edited. A new one supersedes it, and `tests/adr.mjs` enforces that.

## Releases
- Tag a SemVer 2.0 release, `vX.Y.Z`, for each significant uplift. The version follows the conventional commits since the last tag.
- Nothing deploys until the Rust port (ADR 7). A tag publishes a GitHub release only.
- The Season 1 storyline (M10) waits on #54, the copyright question.

## Writing in Aaron's voice
Issues, release notes, commits and docs are written as Aaron: first person, British English, short declarative sentences, evidence before conclusions. No Oxford comma, em dashes, exclamation marks or emoji. Identifiers in backticks. Concise, and never hint that a tool wrote it.
