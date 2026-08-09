// ai-generated: Codex | human-reviewed: yes | date: 2026-07-30
import {
  setRuntimeFieldValue,
  type FieldRuntimeIssue,
  type RuntimeState,
  type RuntimeValue,
  type SetFieldResult,
} from "./template-runtime/declarativeFieldRuntime";
import {
  evaluateTemplateProgression,
  skipRuntimeField,
} from "./template-runtime/declarativeTemplateProgression";
import {
  compileRuntimeMarkdown,
  type CompileRuntimeMarkdownResult,
} from "./template-runtime/declarativeMarkdownCompiler";
import type { ValidatedTemplateStructure } from "./template-runtime/templateSchemaBoundary";
import { viewValidatedTemplate } from "./template-runtime/validatedTemplateModel";

export type StageCandidateOptions = Readonly<{
  sessionId: string;
  baseRevision: number;
  candidateRevision: number;
  referenceDate: string;
  fieldId?: string;
}>;

export type CandidateTransaction = Readonly<{
  sessionId: string;
  templateId: string;
  templateVersion: number;
  fieldId: string;
  baseRevision: number;
  candidateRevision: number;
  canonicalValue: RuntimeValue;
  tentativeState: RuntimeState;
}>;

export type StageCandidateResult =
  | Readonly<{ ok: true; transaction: CandidateTransaction }>
  | Readonly<{ ok: false; issues: readonly FieldRuntimeIssue[] }>;

export type CommitCandidateOptions = Readonly<{
  sessionId: string;
  baseRevision: number;
  candidateRevision: number;
  fieldId?: string;
}>;

export type CommitCandidateResult =
  | Readonly<{ ok: true; state: RuntimeState }>
  | Readonly<{ ok: false; code: "transaction-rejected" }>;

const TRANSACTION_REJECTED = Object.freeze({
  ok: false as const,
  code: "transaction-rejected" as const,
});
const STAGED_TRANSACTION_TOKEN = Symbol("staged-candidate-transaction");

class StagedCandidateTransaction implements CandidateTransaction {
  readonly sessionId: string;
  readonly templateId: string;
  readonly templateVersion: number;
  readonly fieldId: string;
  readonly baseRevision: number;
  readonly candidateRevision: number;
  readonly canonicalValue: RuntimeValue;
  readonly tentativeState: RuntimeState;
  #staged = true;

  constructor(token: typeof STAGED_TRANSACTION_TOKEN, value: CandidateTransaction) {
    if (token !== STAGED_TRANSACTION_TOKEN) {
      throw new TypeError("Candidate transactions can only be created by deterministic staging");
    }
    this.sessionId = value.sessionId;
    this.templateId = value.templateId;
    this.templateVersion = value.templateVersion;
    this.fieldId = value.fieldId;
    this.baseRevision = value.baseRevision;
    this.candidateRevision = value.candidateRevision;
    this.canonicalValue = value.canonicalValue;
    this.tentativeState = value.tentativeState;
  }

  static is(value: CandidateTransaction): value is StagedCandidateTransaction {
    return #staged in value;
  }
}

Object.freeze(StagedCandidateTransaction.prototype);
Object.freeze(StagedCandidateTransaction);

export function stageCandidateTransaction(
  validated: ValidatedTemplateStructure,
  committedState: RuntimeState,
  candidate: unknown,
  options: StageCandidateOptions,
): StageCandidateResult {
  const before = evaluateTemplateProgression(validated, committedState);
  if (before.issues.length > 0) return failure(before.issues);
  const targetFieldId = options.fieldId ?? before.nextFieldId;
  if (!targetFieldId) {
    return failure([{ field: "$", code: "rule-violation" }]);
  }

  const staged = setRuntimeFieldValue(
    validated,
    committedState,
    targetFieldId,
    candidate,
    { mode: "set", referenceDate: options.referenceDate },
  );
  if (!staged.ok) return failure(staged.issues);

  const after = evaluateTemplateProgression(validated, staged.state);
  if (after.issues.length > 0) return failure(after.issues);
  if (!options.fieldId && after.nextFieldId === before.nextFieldId) {
    return failure([{ field: targetFieldId, code: "rule-violation" }]);
  }

  const model = viewValidatedTemplate(validated);
  const canonicalValue = staged.state.values[targetFieldId];
  const transaction = Object.freeze(new StagedCandidateTransaction(STAGED_TRANSACTION_TOKEN, {
    sessionId: options.sessionId,
    templateId: model.template.id,
    templateVersion: model.template.version,
    fieldId: targetFieldId,
    baseRevision: options.baseRevision,
    candidateRevision: options.candidateRevision,
    canonicalValue,
    tentativeState: staged.state,
  }));
  return Object.freeze({ ok: true, transaction });
}

export function commitCandidateTransaction(
  validated: ValidatedTemplateStructure,
  committedState: RuntimeState,
  transaction: CandidateTransaction,
  options: CommitCandidateOptions,
): CommitCandidateResult {
  if (!StagedCandidateTransaction.is(transaction)) return TRANSACTION_REJECTED;

  const model = viewValidatedTemplate(validated);
  const before = evaluateTemplateProgression(validated, committedState);
  if (
    before.issues.length > 0
    || (!before.nextFieldId && !options.fieldId)
    || transaction.sessionId !== options.sessionId
    || transaction.templateId !== model.template.id
    || transaction.templateVersion !== model.template.version
    || transaction.fieldId !== (options.fieldId ?? before.nextFieldId)
    || transaction.baseRevision !== options.baseRevision
    || transaction.candidateRevision !== options.candidateRevision
  ) return TRANSACTION_REJECTED;

  const after = evaluateTemplateProgression(validated, transaction.tentativeState);
  if (after.issues.length > 0 || (!options.fieldId && after.nextFieldId === before.nextFieldId)) {
    return TRANSACTION_REJECTED;
  }
  return Object.freeze({ ok: true, state: transaction.tentativeState });
}

export function skipCurrentInterviewField(
  validated: ValidatedTemplateStructure,
  committedState: RuntimeState,
): SetFieldResult {
  const before = evaluateTemplateProgression(validated, committedState);
  if (before.issues.length > 0) return issueFailure(before.issues);
  if (!before.nextFieldId) {
    return issueFailure([{ field: "$", code: "rule-violation" }]);
  }

  const skipped = skipRuntimeField(validated, committedState, before.nextFieldId);
  if (!skipped.ok) return issueFailure(skipped.issues);
  const after = evaluateTemplateProgression(validated, skipped.state);
  if (after.issues.length > 0) return issueFailure(after.issues);
  return Object.freeze({ ok: true, state: skipped.state });
}

export function compileCompletedInterview(
  validated: ValidatedTemplateStructure,
  committedState: RuntimeState,
): CompileRuntimeMarkdownResult {
  return compileRuntimeMarkdown(validated, committedState);
}

function failure(issues: readonly FieldRuntimeIssue[]): StageCandidateResult {
  return issueFailure(issues);
}

function issueFailure(issues: readonly FieldRuntimeIssue[]): Extract<SetFieldResult, { ok: false }> {
  const sanitized = issues.map(({ field, code }) => Object.freeze({ field, code }));
  return Object.freeze({ ok: false, issues: Object.freeze(sanitized) });
}
