<!-- ai-generated: Codex | human-reviewed: yes | date: 2026-07-23 -->
# Implementation Plan: Task 6 verification closure

## Architecture decisions

- Keep the normal browser test deterministic and independent of GPU/model hosting.
- Treat WebGPU as usable only after a successful `requestAdapter()` call.
- Route custom capability messages before constructing WebLLM's implicit listener and stop them synchronously.
- Keep the real model check as a versioned, opt-in command with a persistent browser cache.
- Defer CI integration; local verification is the approved scope.

## Completed slices

### 1. Production worker foundation

- Root-scoped hashed worker output, production-safe precache and first-navigation control.
- Recorded commits: `875fc1b`, `050e568`.

### 2. P1 exclusive message routing

- Capability messages are consumed by the custom router only.
- WebLLM operations reach the library's constructor-registered listener only.
- Human review of the original P1 fix was approved before its commit.

### 3. Async WebGPU capability — TDD

- RED tests covered absent API, null adapter, available adapter and rejected detection.
- GREEN implementation uses `requestAdapter()` and maps unusable/error states to false.
- Router calls `stopImmediatePropagation()` immediately and retains async work with `waitUntil()`.
- A detector rejection regression test guarantees a valid false response.

### 4. Deterministic E2E hardening

- `npm run test:e2e` owns build, preview and Playwright execution.
- Chromium GPU paths are disabled for a deterministic false capability.
- CDP worker errors, page errors, exact registration count, scope, activation and first-navigation control are asserted.

### 5. Real model verifier

- `DEFAULT_MODEL_ID` is shared by service tests and the temporary runtime probe.
- `npm run verify:webllm` builds the app/probe and uses a persistent Chromium/Vulkan profile.
- The probe checks a real adapter, initializes the model, logs progress, enforces a ten-minute timeout and removes its temporary bundle.
- Evidence: 664 MB loaded, shaders 4/4, WebGPU Intel, successful model initialization.

### 6. Documentation reconciliation

- Spec, plan and README distinguish unit, deterministic E2E and opt-in GPU verification.
- CI and GPU CI remain explicitly deferred.

## Final quality gate

- Run the complete unit suite, deterministic E2E, production build, cached GPU verifier and `git diff --check`.
- Run the mandatory multi-axis `/review`.
- Task 6 è stato committato dopo review umana nel commit `05f083a`.
- Il prossimo ciclo funzionale è tracciato in `specs/webllm-summary.md` e richiede una nuova review prima del commit.
- Il 2026-07-23 lo spike è stato accettato come obiettivo raggiunto; il limite Cache API osservato resta lavoro differito e non riapre Task 6.
