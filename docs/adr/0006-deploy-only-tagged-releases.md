# 6. Deploy only tagged releases

Status: accepted. Supersedes "`main` deploys to staging" in [ADR 5](0005-host-on-cloudflare-workers.md).

## Context

ADR 5 deployed every passing push on `main` to staging. A deploy should be a deliberate release that can be named, compared and rolled back to, not a side effect of a commit.

## Decision

Only a version tag deploys, and only once every CI gate, the GPU suites and frame times included, has passed on that tag.

- A pre-release tag with a hyphen, such as `v0.2.0-rc.1`, deploys to the staging Worker.
- A release tag, such as `v0.2.0`, deploys to the production Worker.
- Pushes to `main` build and test but never deploy.

## Consequences

- Every live build maps to a tag, and every Worker version carries its tag as the deploy message.
- Trying a build on staging means cutting a pre-release tag.
- A tag whose gates fail never deploys. Fixing it means a new tag, never moving the old one.
