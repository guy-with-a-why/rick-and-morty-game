# 5. Host on Cloudflare Workers static assets

Status: accepted.

## Context

A full play loads about 32 MB in 56 files, the largest a 5.7 MB script. Vercel Hobby is for non-commercial use only and caps bandwidth at about 100 GB a month, roughly 3,000 plays. GitHub Pages is free but can't set response headers, so it can't serve the COOP and COEP headers that WASM threads need.

Cloudflare Workers serves static assets free and without a request limit, as long as no Worker code runs for them. The free plan allows 20,000 files per version and 25 MiB per file. A `_headers` file sets response headers without running Worker code.

## Decision

The game is served as Workers static assets from the `dist/` build, with no Worker script.

- Response headers live in a `_headers` file: immutable caching for hashed assets, and COOP and COEP once the game needs them.
- `run_worker_first` stays off. If a feature needs server code, it gets its own Worker and ADR, because Worker requests are capped on the free plan.
- Every file stays under 25 MiB and the build under 20,000 files. The byte budget in `tests/budget.json` already keeps both far away.
- `main` deploys to staging. Only a tag deploys to production (#79).

## Consequences

- Hosting costs nothing at any number of plays, and there's no bandwidth cap.
- Every deploy is a Worker version, so a release can be rolled back to the version before it.
- Deploys need a Cloudflare API token scoped to Workers, stored as a repository secret.
- The site is tied to Cloudflare's free plan terms. Moving means serving the same `dist/` and `_headers` from another host.
