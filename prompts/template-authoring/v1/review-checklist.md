<!-- ai-generated: Codex | human-reviewed: yes | date: 2026-07-27 -->
# Template candidate review checklist

Prompt version: 1.0.3
Schema version: 1
Human-reviewed: no

A model cannot sign or approve this checklist. Functional analyst sign-off and Developer sign-off are independent. Complete the functional review first, correct the YAML, rerun validation, then complete the developer review.

Candidate path: ____________________
Template ID/version: ____________________
Source authorization confirmed by: ____________________
Review date (UTC): ____________________

## Functional analyst sign-off

Mark every item explicitly.

- [ ] The template purpose matches the source document's purpose.
- [ ] Every source-supported item needed from the questionnaire user has a field.
- [ ] No field, fact, requiredness decision, option, bound, or branch was invented.
- [ ] Required and optional choices match the business meaning; optional fields remain explicitly skippable.
- [ ] Field IDs are stable and meaningful; questions are understandable without the source document.
- [ ] Purpose and explanation accurately describe the information requested.
- [ ] Valid examples demonstrate shape/relevance without becoming answers to copy.
- [ ] Invalid examples are clearly irrelevant, incomplete, or wrong-type.
- [ ] Semantic criteria are observable and limited to the current field.
- [ ] Clarification topics ask only for missing details allowed by the field.
- [ ] Deterministic rules reflect explicit business relationships and create no impossible path.
- [ ] Markdown blocks preserve information hierarchy; decorative layout loss is acceptable.
- [ ] Every uncertainty was answered by an authorized analyst and the affected YAML was corrected or explicitly confirmed.
- [ ] unresolved uncertainties: 0
- [ ] No customer data, personal data, secret, long source quotation, or provider transcript was copied into guidance or review metadata.

Functional reviewer name: ____________________
Decision: [ ] approve for developer review  [ ] reject
Signature/date: ____________________

## Developer sign-off

- [ ] `schemaVersion` is `1` and `provenance.promptVersion` is `1.0.3`.
- [ ] Provider, source kind, generated timestamp, and pending review metadata are accurate.
- [ ] `npm run validate:template -- <candidate.yaml>` exits `0`.
- [ ] Validation output and review notes contain no source/candidate values or stack traces.
- [ ] Every field type matches its validation kind and all minimum/maximum pairs are ordered.
- [ ] Enum options and boolean labels are normalized without forbidden duplicates/overlap.
- [ ] Rule targets, conditions, date pairs, field sets, and output references exist and are type compatible.
- [ ] Visibility dependencies are acyclic and required completion is mechanically possible.
- [ ] Every required or conditionally required field is represented in output.
- [ ] List blocks reference only `string-list`; conditional sections are non-recursive.
- [ ] No raw HTML, code, expression, regex, alias, tag, remote reference, URL fetch, or unsupported key exists.
- [ ] The candidate remains `review.status: pending` until both sign-offs and timestamps are applied through the reviewed publication procedure.
- [ ] Full automated tests and production build remain green after adding the template.

Developer reviewer name: ____________________
Decision: [ ] approve for publication preparation  [ ] reject
Signature/date: ____________________

## Finalization record

Only after both approvals:

- set `review.status: approved`;
- set `functionalReviewedAt` and `developerReviewedAt` to the actual UTC sign-off timestamps;
- keep `review.uncertainties` empty;
- rerun `npm run validate:template` and preserve only the pass/fail review record, not template values or provider transcripts.
