<!-- ai-generated: Codex | human-reviewed: yes | date: 2026-07-23 -->
# ADR-001: Accept WebLLM spike and defer cache backend selection

## Status

Accepted

## Date

2026-07-23

## Context

Task 6 had to prove that the production service worker can coexist with WebLLM, report WebGPU capability and initialize a real model. Deterministic Chromium tests passed, and the isolated Vulkan verifier loaded the 664 MB model and completed a minimal inference on WebGPU Intel.

A normal Chrome development profile later raised `QuotaExceededError` while the default WebLLM Cache API backend was initializing. DevTools reported sufficient nominal origin quota, and increasing its simulated custom quota allowed testing to continue. This demonstrates a cache-resilience concern but does not invalidate service-worker routing, WebGPU detection or real model execution.

## Decision

- Accept the Task 6 technical spike as complete and its objective as achieved.
- Keep WebLLM's default Cache API backend for the current spike and summary slices.
- Treat custom DevTools quota as a local test workaround only, never as a production solution.
- Defer the production cache-backend decision until a later slice compares Cache API and IndexedDB under representative browser conditions.

## Alternatives considered

### Switch immediately to IndexedDB

Rejected for this spike because the current objective is already proven and an immediate switch would introduce a new behavior without comparative browser evidence or recovery tests.

### Treat the quota failure as a Task 6 blocker

Rejected because the isolated real verifier proves model initialization and inference, while the failure is specific to storage policy in a separate browser profile.

### Use a high custom quota as the product solution

Rejected because DevTools quota simulation is unavailable to end users and does not define production browser behavior.

## Consequences

- Work can continue on the approved WebLLM summary slices.
- Cache failures remain recoverable and diagnostically visible.
- A future cache-policy slice must cover quota estimation, partial downloads, cleanup, retry behavior and Cache API versus IndexedDB compatibility.
- No claim is made that the current Cache API choice is production-final.
