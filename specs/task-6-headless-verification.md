<!-- ai-generated: Codex | human-reviewed: yes | date: 2026-07-22 -->
# Spec: Task 6 — Service-worker and WebLLM verification

## Objective

Verify the Task 6 WebLLM service-worker integration at two distinct levels:

1. a deterministic, offline-friendly Chromium smoke test for production worker registration, routing and capability reporting;
2. an explicit GPU verifier that initializes the real model and preserves its browser cache between runs.

The default suite must not download a model or require WebGPU. The GPU verifier is opt-in and is not a CI gate.

## Commands

- Unit suite: `npm test -- --run`
- Deterministic browser smoke test: `npm run test:e2e`
- Real GPU/model verification: `npm run verify:webllm`
- Production build: `npm run build`

`verify:webllm` requires a Vulkan-capable host and network access on the first run. Its Chromium profile is retained in `.cache/webllm-profile`; the generated probe bundle is removed after execution.

## Required behavior

### Capability routing

- A request is valid only when it has protocol version `1` and type `capability`.
- The custom listener stops propagation synchronously before WebLLM's implicit listener can consume that request.
- WebLLM messages remain untouched and reach only the library listener.
- Capability detection calls `navigator.gpu.requestAdapter()` asynchronously.
- Missing APIs, a null adapter, and adapter errors all produce `webGpu: false`.
- The response promise is attached to the service-worker event with `waitUntil()`.

### Deterministic Chromium smoke test

- Build and serve production output automatically.
- Disable GPU paths so the expected response is deterministically `webGpu: false`.
- Assert exactly one root-scoped, activated, hashed `/sw-*.js` registration.
- Assert control on the initial navigation without reload.
- Capture both page errors and CDP `ServiceWorker.workerErrorReported` events and require neither.
- Do not initialize or download a model.

### Real WebLLM verifier

- Build a temporary browser probe using the same exported model ID as the application service.
- Launch headless Chromium with a persistent profile and Vulkan flags, without `--no-sandbox`.
- Fail before model download if `requestAdapter()` cannot return an adapter.
- Initialize `Llama-3.2-1B-Instruct-q4f16_1-MLC`, report progress, and require a successful result within ten minutes.

## Success criteria

1. Unit tests cover request validation, exclusive routing, async lifetime, adapter outcomes and detector rejection.
2. `npm run test:e2e` passes with one registration, `webGpu: false`, and no page or worker errors.
3. `npm run verify:webllm` completes a real model initialization on a supported host.
4. `npm run build` succeeds and the generated worker remains root-scoped.
5. Generated changes remain marked `human-reviewed: no` until human review approves them.

## Evidence — 2026-07-22

- Headless smoke: 1 Playwright test passed.
- GPU verifier: 664 MB loaded, GPU shader modules 4/4, `Finish loading on WebGPU - intel`.
- Verified model: `Llama-3.2-1B-Instruct-q4f16_1-MLC`.

## Acceptance — 2026-07-23

- Human review classifies the Task 6 spike objective as achieved.
- The normal Chrome profile reproduced a Cache API `QuotaExceededError`; setting a high custom quota in DevTools allowed local testing to continue.
- The custom quota is test configuration only and is not a production mitigation or user requirement.
- The isolated verifier completed both model initialization and a minimal real completion on WebGPU Intel.
- Cache backend resilience and a possible move to IndexedDB are deferred to a later slice; they do not block acceptance of this technical spike.

## Deferred work

- Adding the deterministic E2E test to CI remains a separate decision.
- GPU-enabled CI remains out of scope.
- Model inference quality and generation output are not asserted here; this verifier covers initialization.
- Evaluate Cache API versus IndexedDB with representative browser profiles and recovery behavior before choosing a production cache policy.
