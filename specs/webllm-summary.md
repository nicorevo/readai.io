<!-- ai-generated: Codex | human-reviewed: yes | date: 2026-07-22 -->
# Spec: WebLLM summary v1

## Objective

Allow the reader to generate an Italian summary of the current Markdown document through an explicit UI action, without changing the original document.

## Behavior

- The action is available from the existing FAB menu and starts only after an explicit click.
- WebLLM is loaded lazily; the initial application bundle must not include the model runtime chunk.
- The panel reports model progress, supports cancellation, and distinguishes initialization from generation errors.
- Recoverable failures expose a stable phase and reason to the UI while preserving the original error for browser diagnostics.
- User-facing errors remain concise and do not expose stack traces or model-internal details.
- A successful result appears in a dedicated, collapsible-ready summary panel and leaves the article untouched.
- The model prompt requests a concise Italian summary grounded in the supplied document.

## Acceptance

- Unit tests cover lazy service loading, prompt shape, progress, abort, initialization failure and generation failure.
- Failure tests prove that the stable error contract and original diagnostic cause are both preserved.
- UI tests cover action state, result rendering, cancellation and document preservation.
- Deterministic Chromium E2E covers the UI contract with a mocked WebLLM chunk and no network model download; it is not evidence that the real model works.
- The opt-in real WebLLM verifier loads the configured model and completes one minimal chat request, failing with the original diagnostic cause when either phase fails.
- Production build keeps WebLLM code split from the main application bundle.

## Commands

- Unit tests: `npm test -- --run`
- Deterministic browser test: `npm run test:e2e`
- Production build: `npm run build`
- Real WebGPU/model verification: `npm run verify:webllm`
- Diff hygiene: `git diff --check`

## Project structure

- `src/llm/webLlmService.ts` owns model initialization, generation and the recoverable error contract.
- `src/ui/ReaderShell.ts` owns user-facing progress and failure presentation.
- `tests/unit/` covers service and UI behavior without downloading a model.
- `tests/e2e/task6-service-worker.spec.ts` covers deterministic browser integration.
- `scripts/verify-webllm.mjs` is the opt-in real WebGPU/model smoke verifier.

## Testing strategy

- Write failing unit tests before changing service or UI behavior.
- Keep CI independent from GPU availability and external model hosting.
- Use the real verifier as the release/review evidence for WebLLM initialization and inference.
- A passing mocked E2E must never be reported as successful real-model verification.

## Boundaries

- Always: preserve the original runtime cause for diagnostics, keep errors recoverable, and run unit, E2E, build and diff checks before review.
- Ask first: change the default model, add dependencies, or make real model downloads part of CI.
- Never: expose stack traces in the UI, silently swallow WebLLM failures, or claim real inference from mocked tests.

## Success criteria

- Initialization and generation failures are distinguishable without breaking the reader.
- Browser diagnostics identify the underlying WebLLM error rather than only `initialization-failed` or `generation-failed`.
- `npm run verify:webllm` proves both model loading and a non-empty completion on a supported host.
- The deterministic suite remains green without GPU or network model access.

## Open questions

- Cache API remains the spike backend. A later slice will compare it with IndexedDB using representative quota, partial-download and recovery scenarios before changing the production policy.
- DevTools custom storage quota is permitted for local spike verification only and must not be treated as a user-facing mitigation.
