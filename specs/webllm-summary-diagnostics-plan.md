<!-- ai-generated: Codex | human-reviewed: yes | date: 2026-07-23 -->
# Implementation Plan: WebLLM summary diagnostics

## Overview

Close the gap between green mocked tests and the failing real browser by preserving WebLLM failure causes, presenting phase-specific recoverable errors, and extending the opt-in verifier through one real completion.

## Architecture decisions

- Keep a discriminated `SummaryResult` as the stable UI boundary; failed results carry a phase, stable reason and original `unknown` cause.
- Log the diagnostic cause at the UI boundary while rendering only a concise phase-specific message.
- Keep deterministic E2E mocked for CI and make the opt-in verifier the only real model/inference smoke test.
- Add no dependencies and do not change the configured model.

## Dependency graph

`SummaryResult` error contract → `ReaderShell` presentation/diagnostics → real verifier completion → full review.

## Task 1: Preserve service failure diagnostics

**Description:** Define and implement the recoverable initialization/generation failure contract using TDD.

**Acceptance criteria:**
- [x] Initialization failure retains its original cause and identifies the initialization phase.
- [x] Generation failure retains its original cause and identifies the generation phase.
- [x] Abort remains distinct and does not report a runtime failure.

**Verification:** `npm test -- --run tests/unit/webLlmClient.test.ts`

**Dependencies:** None

**Files:** `tests/unit/webLlmClient.test.ts`, `src/llm/webLlmService.ts`

**Scope:** Small

## Task 2: Present actionable recoverable errors

**Description:** Test and implement phase-specific user messages and diagnostic console output without exposing technical details in the DOM.

**Acceptance criteria:**
- [x] Initialization and generation failures render different Italian messages.
- [x] The original cause is logged once with its phase.
- [x] Stack traces and internal error text are absent from the summary panel.

**Verification:** `npm test -- --run tests/unit/readerShell.test.ts`

**Dependencies:** Task 1

**Files:** `tests/unit/readerShell.test.ts`, `src/ui/ReaderShell.ts`

**Scope:** Small

## Checkpoint: Recoverable error path

- [x] `npm test -- --run`
- [x] `npm run build`
- [x] Generated code retains the required AI traceability marker.

## Task 3: Verify one real completion

**Description:** Extend the opt-in WebGPU verifier after model loading to request a minimal completion and validate non-empty output.

**Acceptance criteria:**
- [x] The verifier fails with the preserved diagnostic cause for load or generation failures.
- [x] The verifier succeeds only after receiving a non-empty completion.
- [x] The deterministic E2E remains explicitly mocked and unchanged in runtime scope.

**Verification:** `npm run verify:webllm` on a supported host; `npm run test:e2e` for deterministic CI coverage.

**Dependencies:** Task 1

**Files:** `tests/e2e/fixtures/webllm-probe.ts`, `scripts/verify-webllm.mjs`

**Scope:** Small

## Final checkpoint and review

- [x] `npm test -- --run`
- [x] `npm run test:e2e`
- [x] `npm run build`
- [x] `git diff --check`
- [x] Run mandatory multi-axis review and report findings before proposing merge.
- [x] Do not commit; human review and `ai-generated` commit tagging remain mandatory.

## Completion evidence — 2026-07-23

- Unit suite: 44 tests passed across 8 files.
- Deterministic Chromium E2E: 2 tests passed.
- Real verifier: 664 MB model loaded from cache, WebGPU Intel initialized and completion `OK` returned.
- A normal-profile Cache API `QuotaExceededError` was diagnosed separately; IndexedDB evaluation is explicitly deferred and does not invalidate the completed summary slices.

## Risks and mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Browser or GPU host cannot execute WebLLM | Real verification unavailable | Report it separately; never substitute mocked E2E evidence |
| Original error contains sensitive/internal detail | Accidental UI disclosure | Log only to developer console and keep DOM messages static |
| Real completion increases verifier duration | Slow opt-in check | Use a minimal prompt and token limit; retain the existing timeout |

## Open questions

- None.
