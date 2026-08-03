<!-- ai-generated: Codex | human-reviewed: yes | date: 2026-07-27 -->
# Provider compliance report — empty template

Prompt version: 1.0.3
Schema version: 1
Human-reviewed: no

Overall status: **pending**

`pending` means the required authorized trials have not been completed or reviewed. It must never be interpreted as `pass`. Allowed final states are only `pass` and `fail`.

## Allowed evidence fields

For each trial record only:

- provider: `gemini-pro`, `chatgpt-pro`, or `chatgpt-plus`;
- displayed model label: exact non-secret label visible in the provider UI at execution time;
- schema version: `1`;
- prompt version: `1.0.3`;
- synthetic case ID;
- attempt count: `1` or `2`;
- first-attempt category: `pass` or `fail`;
- final category: `pass` or `fail`;
- sanitized issue codes: codes only, or `none`.

Do not record source text, source files, YAML candidates, field values, uncertainty questions, file paths, parser messages, stack traces, prompts copied from the conversation, provider transcripts, personal data, credentials, secrets, or chain-of-thought.

## Trial records

| Provider | Displayed model label | Schema | Prompt | Synthetic case ID | Attempts | First attempt | Final | Sanitized issue codes |
|---|---|---:|---|---|---:|---|---|---|
| pending | pending | 1 | 1.0.3 | pending | 0 | pending | pending | pending |

## Aggregate gate

- Reviewed trial count: 0
- First-attempt passes: 0
- First-attempt compliance: pending
- Corrected candidates passing within one correction: pending
- Required threshold: at least 90% first attempt and 100% after at most one correction
- Gate result: **pending**

The active corpus uses `chatgpt-plus`. Gemini Pro evidence is deferred and is not a
prerequisite for the ChatGPT Plus gate.

## Human review

Evidence reviewed by: pending
Review UTC date: pending
Decision rationale category: pending

If any required run is missing, any final candidate still fails, or evidence contains a forbidden field, set the gate to `fail` or keep it `pending`. Never change thresholds after seeing outcomes.
