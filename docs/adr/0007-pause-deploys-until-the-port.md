# 7. Pause deploys until the Rust port

Status: accepted. Supersedes [ADR 6](0006-deploy-only-tagged-releases.md). The hosting choice in [ADR 5](0005-host-on-cloudflare-workers.md) stands.

## Context

Commits go straight to `main` with no pull requests, so nothing reviews a change before it ships. The TypeScript game is also due to be replaced by the Rust and Bevy port.

## Decision

Nothing deploys until the port is ready to cut over.

- CI has no deploy job and the repository has no Wrangler configuration.
- Version tags follow SemVer 2.0 and still run every gate. A tag publishes a GitHub release only.
- Deploys return with the port, on Cloudflare Workers static assets as ADR 5 chose. Only SemVer tags deploy: pre-releases to staging, releases to production.

## Consequences

- There is no public URL for the TypeScript game, including the Christmas release.
- The Cloudflare secrets stay in the repository unused until the port.
- `SITE_URL` and the generated `_headers` stay in the build, so the port's deploy can reuse them.
