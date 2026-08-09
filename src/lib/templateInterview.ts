// ai-generated: Codex | human-reviewed: yes | date: 2026-07-30
import {
  createRuntimeState,
  type FieldRuntimeIssue,
  type RuntimeState,
} from "./template-runtime/declarativeFieldRuntime";
import { evaluateTemplateProgression } from "./template-runtime/declarativeTemplateProgression";
import {
  projectSemanticField,
  viewValidatedTemplate,
} from "./template-runtime/validatedTemplateModel";
import type { ValidatedTemplateStructure } from "./template-runtime/templateSchemaBoundary";
import {
  MAX_SEMANTIC_TEXT_CODE_POINTS,
  type SemanticAssessmentFailureReason,
  type SemanticAssessment,
  type SemanticAssessmentRequest,
} from "./semanticAssessment";
import {
  commitCandidateTransaction,
  compileCompletedInterview,
  skipCurrentInterviewField,
  stageCandidateTransaction,
  type CandidateTransaction,
} from "./templateInterviewRuntime";
import { getTemplateDefinition } from "./templates";

export type TemplateDefinitionResolver = (
  templateId: string,
) => ValidatedTemplateStructure | undefined;

export type TemplateInterviewHistoryEntry = Readonly<{
  committedState: RuntimeState;
  currentFieldId: string;
  overriddenFieldIds: readonly string[];
}>;

export type TemplateInterviewContext = Readonly<{
  sessionId: string;
  templateId: string;
  templateVersion: number;
  referenceDate: string;
  previousMarkdown: string;
  committedState: RuntimeState;
  committedRevision: number;
  candidateRevision: number;
  requestRevision: number;
  clarificationCounts: Readonly<Record<string, number>>;
  history: readonly TemplateInterviewHistoryEntry[];
  overriddenFieldIds: readonly string[];
  resolveTemplate?: TemplateDefinitionResolver;
}>;

export type TemplateInterviewAssessmentCorrelation = Readonly<{
  sessionId: string;
  templateId: string;
  templateVersion: number;
  fieldId: string;
  baseRevision: number;
  candidateRevision: number;
  requestRevision: number;
}>;

export type TemplateInterviewAskingState = Readonly<{
  phase: "asking";
  context: TemplateInterviewContext;
  currentFieldId: string;
  question: string;
  guidanceExplanation: string;
  canSkip: boolean;
  technicalIssues?: readonly FieldRuntimeIssue[];
  semanticExplanation?: string;
  semanticClarification?: string;
  overrideEligible?: boolean;
  rejectedTransaction?: CandidateTransaction;
  technicalFailure?: SemanticAssessmentFailureReason;
  retryableTransaction?: CandidateTransaction;
  correctionFieldId?: string;
}>;

export type TemplateInterviewState =
  | Readonly<{ phase: "selecting"; previousMarkdown: string; resolveTemplate?: TemplateDefinitionResolver }>
  | Readonly<{ phase: "consent"; context: TemplateInterviewContext }>
  | Readonly<{ phase: "loading"; context: TemplateInterviewContext; progress: number }>
  | Readonly<{
      phase: "assessing";
      context: TemplateInterviewContext;
      currentFieldId: string;
      question: string;
      guidanceExplanation: string;
      assessmentRequest: SemanticAssessmentRequest;
      correlation: TemplateInterviewAssessmentCorrelation;
      pendingTransaction: CandidateTransaction;
      correctionFieldId?: string;
    }>
  | TemplateInterviewAskingState
  | Readonly<{
      phase: "review-ready";
      context: TemplateInterviewContext;
      semanticExplanation: string;
      previewMarkdown: string;
    }>
  | TemplateInterviewTerminalState;

export type TemplateInterviewTerminalState =
  | Readonly<{
      phase: "completed";
      templateId: string;
      templateVersion: number;
      markdown: string;
    }>
  | Readonly<{ phase: "cancelled"; previousMarkdown: string }>;

export type TemplateInterviewEvent =
  | Readonly<{
      type: "SELECT_TEMPLATE";
      templateId: string;
      templateVersion: number;
      sessionId: string;
      referenceDate: string;
    }>
  | Readonly<{ type: "CONSENT" }>
  | Readonly<{ type: "LOAD_PROGRESS"; progress: number }>
  | Readonly<{ type: "MODEL_READY" }>
  | Readonly<{ type: "SUBMIT_CANDIDATE"; candidate: unknown }>
  | Readonly<{
      type: "ASSESSMENT_RESULT";
      correlation: TemplateInterviewAssessmentCorrelation;
      assessment: SemanticAssessment;
    }>
  | Readonly<{ type: "SKIP" }>
  | Readonly<{ type: "OVERRIDE" }>
  | Readonly<{
      type: "ASSESSMENT_FAILURE";
      correlation: TemplateInterviewAssessmentCorrelation;
      reason: SemanticAssessmentFailureReason;
    }>
  | Readonly<{ type: "RETRY" }>
  | Readonly<{ type: "BACK" }>
  | Readonly<{ type: "REOPEN_FIELD"; fieldId: string }>
  | Readonly<{ type: "CONFIRM" }>
  | Readonly<{ type: "CANCEL" }>;

export type TemplateInterviewFailureReason =
  | "invalid-transition"
  | "template-not-found"
  | "template-version-mismatch"
  | "invalid-progress"
  | "invalid-progression";

export type ReduceTemplateInterviewResult =
  | Readonly<{ ok: true; state: TemplateInterviewState }>
  | Readonly<{
      ok: false;
      reason: TemplateInterviewFailureReason;
      state: TemplateInterviewState;
    }>;

export function createTemplateInterview(
  previousMarkdown: string,
  resolveTemplate: TemplateDefinitionResolver = getTemplateDefinition,
): TemplateInterviewState {
  return Object.freeze({
    phase: "selecting",
    previousMarkdown,
    ...(resolveTemplate !== getTemplateDefinition ? { resolveTemplate } : {}),
  });
}

export function reduceTemplateInterview(
  state: TemplateInterviewState,
  event: TemplateInterviewEvent,
): ReduceTemplateInterviewResult {
  if (state.phase === "selecting" && event.type === "SELECT_TEMPLATE") {
    const resolver = state.resolveTemplate ?? getTemplateDefinition;
    const definition = resolver(event.templateId);
    if (!definition) return failure(state, "template-not-found");
    const model = viewValidatedTemplate(definition);
    if (model.template.version !== event.templateVersion) {
      return failure(state, "template-version-mismatch");
    }
    return success(Object.freeze({
      phase: "consent",
      context: createContext(state.previousMarkdown, event, model.fields.map(({ id }) => id), resolver),
    }));
  }

  if (state.phase === "consent" && event.type === "CONSENT") {
    return success(Object.freeze({ phase: "loading", context: state.context, progress: 0 }));
  }

  if (state.phase === "loading" && event.type === "LOAD_PROGRESS") {
    if (
      !Number.isFinite(event.progress) ||
      event.progress < state.progress ||
      event.progress < 0 ||
      event.progress > 100
    ) return failure(state, "invalid-progress");
    return success(Object.freeze({ ...state, progress: event.progress }));
  }

  if (state.phase === "loading" && event.type === "MODEL_READY") {
    const definition = resolveDefinition(state.context.templateId, state.context.resolveTemplate);
    if (!definition) return failure(state, "template-not-found");
    const model = viewValidatedTemplate(definition);
    if (model.template.version !== state.context.templateVersion) {
      return failure(state, "template-version-mismatch");
    }
    const progression = evaluateTemplateProgression(definition, state.context.committedState);
    if (progression.issues.length > 0 || !progression.nextFieldId) {
      return failure(state, "invalid-progression");
    }
    const asking = presentField(definition, state.context, progression.nextFieldId);
    return asking ? success(asking) : failure(state, "invalid-progression");
  }

  if (state.phase === "asking" && event.type === "SUBMIT_CANDIDATE") {
    return submitCandidate(state, event.candidate);
  }

  if (state.phase === "asking" && event.type === "SKIP") {
    return skipCurrentField(state);
  }

  if ((state.phase === "asking" || state.phase === "review-ready") && event.type === "BACK") {
    return goBack(state);
  }

  if (state.phase === "review-ready" && event.type === "REOPEN_FIELD") {
    return reopenField(state, event.fieldId);
  }

  if (state.phase === "asking" && event.type === "OVERRIDE") {
    return overrideCandidate(state);
  }

  if (
    state.phase === "asking" &&
    event.type === "RETRY" &&
    state.retryableTransaction
  ) {
    return retryCandidate(state);
  }

  if (state.phase === "review-ready" && event.type === "CONFIRM") {
    return success(Object.freeze({
      phase: "completed",
      templateId: state.context.templateId,
      templateVersion: state.context.templateVersion,
      markdown: state.previewMarkdown,
    }));
  }

  if (
    (state.phase === "selecting" || state.phase === "consent" || state.phase === "loading" ||
      state.phase === "asking" || state.phase === "review-ready" || state.phase === "assessing") &&
    event.type === "CANCEL"
  ) {
    return success(Object.freeze({ phase: "cancelled", previousMarkdown: state.phase === "selecting" ? state.previousMarkdown : state.context.previousMarkdown }));
  }

  if (
    state.phase === "assessing" &&
    event.type === "ASSESSMENT_RESULT" &&
    sameCorrelation(state.correlation, event.correlation)
  ) {
    const explanation = boundedExplanation(event.assessment.explanation);
    if (!explanation) return failure(state, "invalid-transition");
    return event.assessment.classification === "accepted"
      ? acceptCandidate(state, explanation)
      : rejectCandidate(state, explanation, event.assessment.clarification?.question);
  }

  if (
    state.phase === "assessing" &&
    event.type === "ASSESSMENT_FAILURE" &&
    sameCorrelation(state.correlation, event.correlation)
  ) {
    return success(Object.freeze({
      phase: "asking",
      context: state.context,
      currentFieldId: state.currentFieldId,
      question: state.question,
      guidanceExplanation: state.guidanceExplanation,
      canSkip: false,
      technicalFailure: event.reason,
      retryableTransaction: state.pendingTransaction,
    }));
  }

  return failure(state, "invalid-transition");
}

function skipCurrentField(state: TemplateInterviewAskingState): ReduceTemplateInterviewResult {
  const definition = resolveDefinition(state.context.templateId, state.context.resolveTemplate);
  if (!definition) return failure(state, "template-not-found");
  const skipped = skipCurrentInterviewField(definition, state.context.committedState);
  if (!skipped.ok) return failure(state, "invalid-progression");
  const context = Object.freeze({
    ...state.context,
    committedState: skipped.state,
    committedRevision: state.context.committedRevision + 1,
    history: Object.freeze([...state.context.history, Object.freeze({
      committedState: state.context.committedState,
      currentFieldId: state.currentFieldId,
      overriddenFieldIds: state.context.overriddenFieldIds,
    })]),
  });
  return advanceAfterCommit(definition, context, state);
}

function rejectCandidate(
  state: Extract<TemplateInterviewState, { phase: "assessing" }>,
  explanation: string,
  clarification: string | undefined,
): ReduceTemplateInterviewResult {
  const used = state.context.clarificationCounts[state.currentFieldId] ?? 0;
  const max = state.assessmentRequest.budget.max;
  const nextUsed = used < max ? used + 1 : used;
  if (used < max && !boundedExplanation(clarification ?? "")) {
    return failure(state, "invalid-transition");
  }
  const clarificationCounts = Object.freeze({
    ...state.context.clarificationCounts,
    [state.currentFieldId]: nextUsed,
  });
  const context = Object.freeze({ ...state.context, clarificationCounts });
  return success(Object.freeze({
    phase: "asking",
    context,
    currentFieldId: state.currentFieldId,
    question: state.question,
    guidanceExplanation: state.guidanceExplanation,
    canSkip: false,
    semanticExplanation: explanation,
    ...(clarification ? { semanticClarification: boundedExplanation(clarification) } : {}),
    overrideEligible: nextUsed >= max,
    rejectedTransaction: state.pendingTransaction,
  }));
}

function overrideCandidate(state: TemplateInterviewAskingState): ReduceTemplateInterviewResult {
  if (!state.overrideEligible || !state.rejectedTransaction) {
    return failure(state, "invalid-transition");
  }
  const definition = resolveDefinition(state.context.templateId, state.context.resolveTemplate);
  if (!definition) return failure(state, "template-not-found");
  const committed = commitCandidateTransaction(
    definition,
    state.context.committedState,
    state.rejectedTransaction,
    {
      sessionId: state.context.sessionId,
      baseRevision: state.context.committedRevision,
      candidateRevision: state.rejectedTransaction.candidateRevision,
      fieldId: state.currentFieldId,
    },
  );
  if (!committed.ok) return failure(state, "invalid-transition");
  const context = Object.freeze({
    ...state.context,
    committedState: committed.state,
    committedRevision: state.context.committedRevision + 1,
    overriddenFieldIds: Object.freeze([...state.context.overriddenFieldIds, state.currentFieldId]),
    history: Object.freeze([...state.context.history, Object.freeze({
      committedState: state.context.committedState,
      currentFieldId: state.currentFieldId,
      overriddenFieldIds: state.context.overriddenFieldIds,
    })]),
  });
  return advanceAfterCommit(definition, context, state);
}

function retryCandidate(state: TemplateInterviewAskingState): ReduceTemplateInterviewResult {
  const transaction = state.retryableTransaction;
  if (!transaction) return failure(state, "invalid-transition");
  const definition = resolveDefinition(state.context.templateId, state.context.resolveTemplate);
  const projection = definition && projectSemanticField(definition, state.currentFieldId);
  if (!definition || !projection) return failure(state, "invalid-progression");
  const used = state.context.clarificationCounts[state.currentFieldId] ?? 0;
  const requestRevision = state.context.requestRevision + 1;
  const context = Object.freeze({ ...state.context, requestRevision });
  const assessmentRequest = Object.freeze({
    projection,
    candidate: transaction.canonicalValue,
    budget: Object.freeze({
      used,
      max: projection.maxClarificationsPerField,
      canClarify: used < projection.maxClarificationsPerField,
    }),
  });
  const correlation = Object.freeze({
    sessionId: context.sessionId,
    templateId: context.templateId,
    templateVersion: context.templateVersion,
    fieldId: state.currentFieldId,
    baseRevision: context.committedRevision,
    candidateRevision: transaction.candidateRevision,
    requestRevision,
  });
  return success(Object.freeze({
    phase: "assessing",
    context,
    currentFieldId: state.currentFieldId,
    question: state.question,
    guidanceExplanation: state.guidanceExplanation,
    assessmentRequest,
    correlation,
    pendingTransaction: transaction,
  }));
}

function submitCandidate(
  state: TemplateInterviewAskingState,
  candidate: unknown,
): ReduceTemplateInterviewResult {
  const definition = resolveDefinition(state.context.templateId, state.context.resolveTemplate);
  if (!definition) return failure(state, "template-not-found");
  const model = viewValidatedTemplate(definition);
  if (model.template.version !== state.context.templateVersion) {
    return failure(state, "template-version-mismatch");
  }
  const candidateRevision = state.context.candidateRevision + 1;
  const staged = stageCandidateTransaction(definition, state.context.committedState, candidate, {
    sessionId: state.context.sessionId,
    baseRevision: state.context.committedRevision,
    candidateRevision,
    referenceDate: state.context.referenceDate,
    ...(state.correctionFieldId ? { fieldId: state.correctionFieldId } : {}),
  });
  if (!staged.ok) {
    const asking = presentField(definition, state.context, state.currentFieldId, {
      technicalIssues: staged.issues,
    });
    return asking ? success(asking) : failure(state, "invalid-progression");
  }
  if (staged.transaction.fieldId !== state.currentFieldId) {
    return failure(state, "invalid-progression");
  }
  const projection = projectSemanticField(definition, state.currentFieldId);
  if (!projection) return failure(state, "invalid-progression");
  const requestRevision = state.context.requestRevision + 1;
  const used = state.context.clarificationCounts[state.currentFieldId] ?? 0;
  const assessmentRequest = Object.freeze({
    projection,
    candidate: staged.transaction.canonicalValue,
    budget: Object.freeze({
      used,
      max: projection.maxClarificationsPerField,
      canClarify: used < projection.maxClarificationsPerField,
    }),
  });
  const context = Object.freeze({ ...state.context, candidateRevision, requestRevision });
  const correlation = Object.freeze({
    sessionId: context.sessionId,
    templateId: context.templateId,
    templateVersion: context.templateVersion,
    fieldId: state.currentFieldId,
    baseRevision: context.committedRevision,
    candidateRevision,
    requestRevision,
  });
  return success(Object.freeze({
    phase: "assessing",
    context,
    currentFieldId: state.currentFieldId,
    question: state.question,
    guidanceExplanation: state.guidanceExplanation,
    assessmentRequest,
    correlation,
    pendingTransaction: staged.transaction,
    ...(state.correctionFieldId ? { correctionFieldId: state.correctionFieldId } : {}),
  }));
}

function acceptCandidate(
  state: Extract<TemplateInterviewState, { phase: "assessing" }>,
  semanticExplanation: string,
): ReduceTemplateInterviewResult {
  const definition = resolveDefinition(state.context.templateId, state.context.resolveTemplate);
  if (!definition) return failure(state, "template-not-found");
  if (viewValidatedTemplate(definition).template.version !== state.context.templateVersion) {
    return failure(state, "template-version-mismatch");
  }
  const committed = commitCandidateTransaction(
    definition,
    state.context.committedState,
    state.pendingTransaction,
    {
      sessionId: state.context.sessionId,
      baseRevision: state.context.committedRevision,
      candidateRevision: state.context.candidateRevision,
      ...(state.correctionFieldId ? { fieldId: state.correctionFieldId } : {}),
    },
  );
  if (!committed.ok) return failure(state, "invalid-progression");
  const progression = evaluateTemplateProgression(definition, committed.state);
  if (progression.issues.length > 0) return failure(state, "invalid-progression");
  const snapshot = Object.freeze({
    committedState: state.context.committedState,
    currentFieldId: state.currentFieldId,
    overriddenFieldIds: state.context.overriddenFieldIds,
  });
  const context = Object.freeze({
    ...state.context,
    committedState: committed.state,
    committedRevision: state.context.committedRevision + 1,
    history: Object.freeze([...state.context.history, snapshot]),
    overriddenFieldIds: state.correctionFieldId
      ? Object.freeze(state.context.overriddenFieldIds.filter((id) => id !== state.correctionFieldId))
      : state.context.overriddenFieldIds,
  });
  if (progression.nextFieldId) {
    const asking = presentField(definition, context, progression.nextFieldId, {
      semanticExplanation,
    });
    return asking ? success(asking) : failure(state, "invalid-progression");
  }
  if (!progression.complete) return failure(state, "invalid-progression");
  const compiled = compileCompletedInterview(definition, context.committedState);
  return compiled.ok
    ? success(Object.freeze({ phase: "review-ready", context, semanticExplanation, previewMarkdown: compiled.markdown }))
    : failure(state, "invalid-progression");
}

function advanceAfterCommit(
  definition: NonNullable<ReturnType<typeof getTemplateDefinition>>,
  context: TemplateInterviewContext,
  fallback: TemplateInterviewState,
): ReduceTemplateInterviewResult {
  const progression = evaluateTemplateProgression(definition, context.committedState);
  if (progression.issues.length > 0) return failure(fallback, "invalid-progression");
  if (progression.nextFieldId) {
    const asking = presentField(definition, context, progression.nextFieldId);
    return asking ? success(asking) : failure(fallback, "invalid-progression");
  }
  const compiled = compileCompletedInterview(definition, context.committedState);
  return compiled.ok
    ? success(Object.freeze({ phase: "review-ready", context, semanticExplanation: "", previewMarkdown: compiled.markdown }))
    : failure(fallback, "invalid-progression");
}

function presentField(
  definition: NonNullable<ReturnType<typeof getTemplateDefinition>>,
  context: TemplateInterviewContext,
  fieldId: string,
  presentation: Pick<
    TemplateInterviewAskingState,
    "technicalIssues" | "semanticExplanation"
  > = {},
): TemplateInterviewAskingState | undefined {
  const field = viewValidatedTemplate(definition).fields.find(({ id }) => id === fieldId);
  return field && Object.freeze({
    phase: "asking",
    context,
    currentFieldId: field.id,
    question: field.question,
    guidanceExplanation: field.guidance.explanation,
    canSkip: !evaluateTemplateProgression(definition, context.committedState).requiredFieldIds.includes(field.id),
    ...presentation,
  });
}

function goBack(state: Extract<TemplateInterviewState, { phase: "asking" | "review-ready" }>): ReduceTemplateInterviewResult {
  const snapshot = state.context.history[state.context.history.length - 1];
  if (!snapshot) return failure(state, "invalid-transition");
  const context = Object.freeze({
    ...state.context,
    committedState: snapshot.committedState,
    history: Object.freeze(state.context.history.slice(0, -1)),
    overriddenFieldIds: snapshot.overriddenFieldIds,
  });
  const definition = resolveDefinition(context.templateId, context.resolveTemplate);
  if (!definition) return failure(state, "template-not-found");
  const asking = presentField(definition, context, snapshot.currentFieldId);
  return asking ? success(asking) : failure(state, "invalid-progression");
}

function reopenField(
  state: Extract<TemplateInterviewState, { phase: "review-ready" }>,
  fieldId: string,
): ReduceTemplateInterviewResult {
  const definition = resolveDefinition(state.context.templateId, state.context.resolveTemplate);
  const field = definition && viewValidatedTemplate(definition).fields.find(({ id }) => id === fieldId);
  const progression = definition && evaluateTemplateProgression(definition, state.context.committedState);
  if (!field || !progression || !progression.visibleFieldIds.includes(fieldId)) {
    return failure(state, "invalid-transition");
  }
  return success(Object.freeze({
    phase: "asking",
    context: state.context,
    currentFieldId: field.id,
    question: field.question,
    guidanceExplanation: field.guidance.explanation,
    canSkip: false,
    correctionFieldId: fieldId,
  }));
}

function sameCorrelation(
  expected: TemplateInterviewAssessmentCorrelation,
  actual: TemplateInterviewAssessmentCorrelation,
): boolean {
  return expected.sessionId === actual.sessionId &&
    expected.templateId === actual.templateId &&
    expected.templateVersion === actual.templateVersion &&
    expected.fieldId === actual.fieldId &&
    expected.baseRevision === actual.baseRevision &&
    expected.candidateRevision === actual.candidateRevision &&
    expected.requestRevision === actual.requestRevision;
}

function boundedExplanation(value: string): string | undefined {
  const text = value.trim();
  if (!text) return undefined;
  let length = 0;
  for (const _codePoint of text) {
    length += 1;
    if (length > MAX_SEMANTIC_TEXT_CODE_POINTS) return undefined;
  }
  return text;
}

function createContext(
  previousMarkdown: string,
  event: Extract<TemplateInterviewEvent, { type: "SELECT_TEMPLATE" }>,
  fieldIds: readonly string[],
  resolveTemplate: TemplateDefinitionResolver,
): TemplateInterviewContext {
  const clarificationCounts = Object.freeze(Object.fromEntries(
    fieldIds.map((fieldId) => [fieldId, 0]),
  ));
  return Object.freeze({
    sessionId: event.sessionId,
    templateId: event.templateId,
    templateVersion: event.templateVersion,
    referenceDate: event.referenceDate,
    previousMarkdown,
    committedState: createRuntimeState(),
    committedRevision: 0,
    candidateRevision: 0,
    requestRevision: 0,
    clarificationCounts,
    history: Object.freeze([]),
    overriddenFieldIds: Object.freeze([]),
    ...(resolveTemplate !== getTemplateDefinition ? { resolveTemplate } : {}),
  });
}

function resolveDefinition(
  templateId: string,
  resolver?: TemplateDefinitionResolver,
): ValidatedTemplateStructure | undefined {
  return (resolver ?? getTemplateDefinition)(templateId);
}

function success(state: TemplateInterviewState): ReduceTemplateInterviewResult {
  return Object.freeze({ ok: true, state });
}

function failure(
  state: TemplateInterviewState,
  reason: TemplateInterviewFailureReason,
): ReduceTemplateInterviewResult {
  return Object.freeze({ ok: false, reason, state });
}
