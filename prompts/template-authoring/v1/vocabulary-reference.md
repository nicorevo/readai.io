<!-- ai-generated: Codex | human-reviewed: yes | date: 2026-07-27 -->
# Closed vocabulary reference

Prompt version: 1.0.3
Schema version: 1
Human-reviewed: no

This is a human-readable index. `schemas/template-v1.schema.json` remains authoritative for required properties, shapes, patterns, and bounds. No other value is supported.

## Root sections

`schemaVersion`, `template`, `provenance`, `review`, `fields`, `rules`, `conversation`, `output`.

Provider values: `gemini-pro`, `chatgpt-pro`, `chatgpt-plus`, `manual-migration`. Each external authoring wrapper MUST emit its exact provider value. `manual-migration` is reserved for a reviewed developer/analyst transcription of an existing executable template and MUST NOT be emitted by an external authoring model. Source kinds: `pdf`, `docx`, `odt`, `markdown`, `text`, `other`. Review states: `pending`, `approved`, `rejected`.

Uncertainty codes: `source-ambiguous`, `source-missing`, `mapping-uncertain`. Generated candidates use `pending`; `approved` requires both human timestamps and no uncertainty entries.

## Field types and matching validation kinds

- `string` → `string`: trimming and minimum/maximum length.
- `date` → `date`: locale `it-IT`; inputs `iso-date`, `it-day-month-year`, `it-relative-date`; output `iso-date`.
- `enum` → `enum`: explicit options and case-sensitivity policy.
- `string-list` → `string-list`: item trimming, list cardinality, item-length bounds.
- `boolean` → `boolean`: locale `it-IT` and disjoint true/false labels.
- `integer` → `integer`: `plain-integer` input and numeric bounds.
- `decimal` → `decimal`: locale `it-IT`, `plain-decimal` or `it-decimal`, numeric bounds and decimal places.

A field type and its validation `kind` must match. Cross-property minimum values must not exceed their corresponding maximum values.

## Guidance

Every field has a user-facing `help` message plus `purpose`, `explanation`, `validExamples`, `invalidExamples`, `semanticCriteria`, and `clarificationTopics`. Lists are bounded and non-empty. Each list item is one YAML scalar string. Objects, mappings, and nested lists are invalid. Structured content must be represented as concise text within that scalar. Guidance is advisory context for the current field; deterministic validation remains authoritative.

## Cross-field rules

- `required-if`: target becomes required when its condition is true.
- `visible-if`: target is offered only when its condition is true.
- `date-order`: `laterField` must not precede `earlierField`; both are distinct date fields.
- `mutually-exclusive`: no more than one referenced field may contain a value.
- `at-least-one`: at least one referenced field must contain a value.

Rules may not contain expressions or model-selected behavior.

## Condition operators

- `equals`, `not-equals`: compare a typed literal compatible with the referenced scalar field.
- `is-empty`, `is-not-empty`: presence tests without a `value` property.
- `includes`: membership test for a `string-list` field.

Condition fields must exist. The schema defines the exact comparison/presence object shapes.

## Markdown output blocks

- `heading`: literal text or one field, plus a level from 1 through 6.
- `paragraph`: literal text or one field.
- `label-value`: one label and one field.
- `table`: one or more header/field columns.
- `list`: `ordered` or `unordered`, referencing a `string-list` field.
- `conditional-section`: title, supported condition, and bounded non-recursive basic blocks.

Format is only `markdown`. Raw HTML, arbitrary templates, nested conditional sections, and executable blocks are unsupported.

## Conversation

`maxClarificationsPerField` is 1 through 3. `allowUserOverrideAfterClarification` is always true. Override can accept only a technically valid candidate and never bypass deterministic constraints.
