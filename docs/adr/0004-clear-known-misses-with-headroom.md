# 4. Clear known misses with headroom

Status: accepted. Supersedes the 15 ms clear line in [ADR 3](0003-frame-cost.md).

## Context

ADR 3 takes a scene off `frameExceptions` once its p95 frame cost is at or under 15 ms. On the RTX 3060, `linked` measured between 14.0 and 17.5 ms over five runs of the same build. So it could fail one run as a miss and the next as cleared, which is the flapping ADR 3 set out to stop.

## Decision

A listed scene must come off `frameExceptions` once its p95 frame cost is at or under 13 ms and its average frame rate is at least 59 FPS. Between those lines and the targets in ADR 3, a listed scene neither fails nor clears.

## Consequences

- A scene comes off the list only once it holds 60 FPS with about 20% to spare, so it stays off.
- A listed scene that improves to between 13 and 16.7 ms needs its issue closed by hand.
