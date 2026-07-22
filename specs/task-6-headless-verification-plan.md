<!-- ai-generated: Codex | human-reviewed: yes | date: 2026-07-22 -->
# Implementation Plan: Task 6 headless verification

## Overview

Add one deterministic Playwright smoke test that exercises the existing production service-worker integration without downloading a WebLLM model.

## Architecture Decisions

- Run against `vite preview`, so the test verifies the hashed production worker rather than Vite development behavior.
- Use Playwright Chromium with service workers allowed and readiness/state events instead of fixed delays.
- Treat WebGPU availability as diagnostic data; validate the protocol shape on both GPU and non-GPU hosts.

## Task 1: RED — Encode the browser contract

**Acceptance criteria:**

- A Playwright test loads the production app and captures page/worker errors.
- It waits for one activated `sw-*.js` registration and validates the versioned capability response.
- The new test initially cannot run because the Playwright runner/configuration is absent, proving the missing verification layer.

**Verification:** `npx playwright test tests/e2e/task6-service-worker.spec.ts --project=chromium`

**Dependencies:** Approved Task 6 headless spec.

**Files:** `tests/e2e/task6-service-worker.spec.ts`

## Task 2: RED — Guard production precache URLs

**Acceptance criteria:**

- A unit regression test rejects development-only `/src/*` entries in the static precache.
- The test fails against the current worker asset list.

**Verification:** `npm test -- --run tests/unit/serviceWorkerCache.test.ts`

**Dependencies:** Task 1, which exposed the production install failure.

**Files:** `tests/unit/serviceWorkerCache.test.ts`, `src/sw.ts` only if exporting the asset list is required for testing.

## Task 3: GREEN — Correct the production precache

**Acceptance criteria:**

- Static precache URLs all resolve from the production output.
- No development-only `/src/*` URL remains and no hashed bundle filename is hard-coded.
- Existing runtime caching behavior remains unchanged.

**Verification:**

- `npm test -- --run tests/unit/serviceWorkerCache.test.ts`
- `npm run build`

**Dependencies:** Task 2.

**Files:** `src/sw.ts`, `src/lib/pwaCache.ts`, `vite.config.ts`

The Vite 4 worker output is configured as a root-level hashed `sw-*.js` entry so its default scope is `/`. This follows the documented Vite 4 `worker.rollupOptions` extension point and avoids server-specific scope headers.

## Task 4: GREEN — Add the minimum runner configuration

**Acceptance criteria:**

- Playwright Test is pinned as a development dependency.
- Chromium runs against a production build/preview with service workers enabled.
- The smoke test passes without requiring WebGPU or an external model download.

**Verification:**

- `npx playwright test tests/e2e/task6-service-worker.spec.ts --project=chromium`
- `npm test -- --run`
- `npm run build`

**Dependencies:** Task 3.

**Files:** `package.json`, `package-lock.json`, `playwright.config.ts`

## Checkpoint: Review readiness

- All success criteria in the approved spec are evidenced except the separately scoped GPU model-load check.
- Run `/review` before proposing merge.
- Do not commit; generated code remains marked `human-reviewed: no` until human review.

## Task 5: Control the first navigation

**Acceptance criteria:**

- Activation awaits outdated-cache deletion and `clients.claim()`.
- The initial page receives a service-worker controller without reload.
- Existing WebLLM routing, build, unit tests, and browser smoke test remain green.

**TDD verification:**

- RED: `npm test -- --run tests/unit/serviceWorkerCache.test.ts` fails before the activation helper claims clients.
- GREEN: the focused test passes after the minimal activation change.
- E2E: `npx playwright test tests/e2e/task6-service-worker.spec.ts --project=chromium` asserts a non-null controller on the first navigation.

**Dependencies:** Tasks 1–4 and the successful GPU model-load probe.

**Files:** `src/lib/pwaCache.ts`, `src/sw.ts`, `tests/unit/serviceWorkerCache.test.ts`, `tests/e2e/task6-service-worker.spec.ts`.

**Source:** https://developer.mozilla.org/en-US/docs/Web/API/Clients/claim

## Risks and Mitigations

- Browser binary missing: install only Chromium with `npx playwright install chromium` after dependency setup.
- Stale service-worker state: use a fresh Playwright context per test.
- Headless GPU variance: assert a boolean capability, not a specific true/false value.
