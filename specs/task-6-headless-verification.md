<!-- ai-generated: Codex | human-reviewed: yes | date: 2026-07-22 -->
# Spec: Task 6 — Headless service-worker verification

## Objective

Add an automated Chromium smoke test for the Task 6 WebLLM service-worker integration. The test proves that the production application registers and activates the generated module service worker and receives its WebGPU capability response. It does not treat headless execution as proof that a model can run on end-user GPU hardware.

The headless test exposed a production install failure: the worker precache includes development-only `/src/*` URLs that return 404 from `vite preview`. This slice also corrects that root cause.

The model-load probe exposed a first-navigation failure: the worker activates but does not control the page until reload. This slice must claim in-scope clients during activation so WebLLM can initialize on the first visit.

## Tech Stack

- TypeScript and Vite 4, matching the existing application.
- Vitest 4 for the existing unit suite.
- Playwright Test with Chromium for the new browser smoke test.
- `@mlc-ai/web-llm` 0.2.84, already pinned by Task 6.

## Commands

- Install browser runtime: `npx playwright install chromium`
- Unit tests: `npm test -- --run`
- Headless smoke test: `npx playwright test tests/e2e/task6-service-worker.spec.ts --project=chromium`
- Production build: `npm run build`
- Production preview: `npm run preview -- --host 127.0.0.1`

## Project Structure

- `src/` — existing application and service-worker sources.
- `tests/unit/` — existing isolated Vitest tests.
- `tests/e2e/` — Playwright browser smoke tests.
- `playwright.config.ts` — Chromium and production web-server configuration.
- `specs/` — feature specifications and acceptance criteria.

## Code Style

Generated TypeScript files and generated code blocks retain the required traceability marker:

```ts
// ai-generated: Codex | human-reviewed: no | date: 2026-07-22
const registration = await navigator.serviceWorker.ready;
```

Use explicit names, no fixed sleeps, and browser-native readiness events or state checks.

## Testing Strategy

- Keep current unit tests as the fast majority of the test pyramid.
- Add a unit regression test proving that every static precache URL is a production-public URL and no `/src/*` entry remains.
- Add a unit regression test proving activation awaits both cache cleanup and `clients.claim()`.
- Add one Chromium smoke test against a Vite production build/preview.
- Keep service workers enabled and wait for activation deterministically.
- Assert that the first page becomes controlled without reload.
- Assert that the registered worker URL is the generated Vite worker asset at the application root, giving it `/` scope.
- Send the versioned Task 6 capability request and assert a valid capability response.
- Record whether WebGPU is available, but do not fail solely because a headless host has no GPU.
- Do not initialize or download a WebLLM model in the default automated test.
- Preserve a separate manual acceptance check on a GPU-enabled Chrome environment for actual model initialization.

## Boundaries

- Always: run the existing unit suite, the new smoke test, and the production build.
- Always: use Chromium because Playwright service-worker inspection is Chromium-only.
- Always: leave service workers enabled in the test context.
- Ask first: add or upgrade Playwright, change CI, or add GPU-specific browser flags.
- Never: use `--no-sandbox` as an application default or claim WebGPU support from a mocked capability.
- Never: make the standard suite download a model or depend on external model hosting.
- Never: delete or weaken existing Task 6 tests to make the browser test pass.
- Never: hard-code Vite hashed bundle names in the source precache list.
- Never: rely on a deployment-specific `Service-Worker-Allowed` response header to expand an `/assets/` worker scope.

## Success Criteria

1. The production build completes successfully.
2. Chromium loads the production preview without uncaught page or service-worker errors.
3. Exactly one Task 6 service worker is registered and reaches the `activated` state.
4. Its script is the hashed Vite-generated `/sw-*.js` module asset, and the worker controls the root application scope.
5. A versioned capability request receives a response with the expected protocol version, `type: "capability"`, and a boolean `webGpu` field.
6. The smoke test passes on a machine without WebGPU when the response reports `webGpu: false`.
7. Existing unit tests remain green.
8. Actual model initialization remains explicitly marked as requiring a separate GPU-enabled Chrome verification.
9. The worker precache contains no development-only `/src/*` URL, so `cache.addAll()` succeeds against the production preview.
10. `navigator.serviceWorker.ready` resolves for the root page, satisfying the controller requirement of `CreateServiceWorkerMLCEngine`.
11. `navigator.serviceWorker.controller` is non-null on the initial navigation after activation; the test must not reload the page.

## Open Questions

- Whether to add the smoke test to CI is intentionally deferred until the local headless test is stable.
- GPU-enabled CI and Vulkan launch flags are out of scope for this slice.
- Automated discovery and precaching of hashed Vite assets is out of scope; the existing fetch handler serves cache misses from the network without persisting them.
- `skipWaiting()` is out of scope because replacing a worker that already controls open pages requires a separate update policy; immediate control here uses `clients.claim()` only after normal activation.
