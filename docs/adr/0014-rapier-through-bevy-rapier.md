# 14. Keep Rapier through `bevy_rapier3d`

Status: accepted. Applies to the Bevy port, which #15 decides.

## Context

The TypeScript game moves the player with Rapier's kinematic character controller, through `@dimforge/rapier3d-compat`. `src/motion.ts` relies on its autostep, its grounded flag and collider filters for portal openings.

Bevy 0.20 has two maintained physics crates. `bevy_rapier3d` 0.37 wraps Rapier 0.36. `avian3d` 0.8 is written for Bevy's ECS.

The #16 spike walks the garage with `bevy_rapier3d` 0.37. It uses the same capsule, autostep, walk speeds, gravity and jump as `src/motion.ts`, on a fixed 60 Hz step, and crosses a portal both ways on WebGL2 with no errors (`engine/spike/check.mjs`).

From the crate sources:

- Avian 0.8 offers `MoveAndSlide`, which sweeps and slides. It has no autostep, ground snap or grounded output, so the TypeScript controller would need those rebuilt.
- Both crates offer an `enhanced-determinism` feature for cross-platform determinism. Determinism doesn't separate them.
- Built with the spike's Bevy features and one kinematic capsule, `bevy_rapier3d` adds 2.50 MB to the optimised WASM, 0.58 MB after brotli. `avian3d` adds 2.96 MB, 0.51 MB after brotli. Size doesn't separate them either.

## Decision

- The port uses Rapier through `bevy_rapier3d`, pinned to an exact version with default features off and `dim3` on.
- The player uses Rapier's kinematic character controller with the settings in `src/motion.ts`.
- Physics steps in `FixedUpdate` at 60 Hz, as the TypeScript game does.
- `enhanced-determinism` goes on only when replay tests need it, with its cost measured first.
- Only `garage-physics` depends on `bevy_rapier3d` ([ADR 12](0012-crate-architecture.md)).

## Consequences

- The controller, its tuning and the walking tests carry over from the TypeScript game.
- Rapier keeps its own world and syncs it with Bevy every step. Avian would avoid that copy.
- A Bevy upgrade waits for a `bevy_rapier3d` release. Version 0.37 followed Bevy 0.20.0 by two days, and `avian3d` 0.8 by twelve.
