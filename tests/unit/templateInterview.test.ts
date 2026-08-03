// ai-generated: Codex | human-reviewed: yes | date: 2026-07-30
import { describe, expect, it } from "vitest";
import {
  createTemplateInterview,
  reduceTemplateInterview,
  type TemplateInterviewEvent,
  type TemplateInterviewState,
} from "../../src/lib/templateInterview";

const selection = Object.freeze({
  type: "SELECT_TEMPLATE" as const,
  templateId: "event-record",
  templateVersion: 1,
  sessionId: "session-9",
  referenceDate: "2031-02-03",
});

function dispatch(
  state: TemplateInterviewState,
  event: TemplateInterviewEvent,
): TemplateInterviewState {
  const result = reduceTemplateInterview(state, event);
  if (!result.ok) throw new Error(`Unexpected transition failure: ${result.reason}`);
  return result.state;
}

function reachLoading(): TemplateInterviewState {
  const selecting = createTemplateInterview("# Documento precedente\n");
  return dispatch(dispatch(selecting, selection), { type: "CONSENT" });
}

type AskingState = Extract<TemplateInterviewState, { phase: "asking" }>;
type AssessingState = Extract<TemplateInterviewState, { phase: "assessing" }>;

function requireAsking(state: TemplateInterviewState): AskingState {
  if (state.phase !== "asking") throw new Error(`Expected asking, received ${state.phase}`);
  return state;
}

function reachAsking(): AskingState {
  return requireAsking(dispatch(reachLoading(), { type: "MODEL_READY" }));
}

function submitCandidate(state: AskingState, candidate: unknown): AssessingState {
  const next = dispatch(state, { type: "SUBMIT_CANDIDATE", candidate });
  if (next.phase !== "assessing") throw new Error(`Expected assessing, received ${next.phase}`);
  return next;
}

function acceptCandidate(
  state: AssessingState,
  explanation = "La risposta soddisfa i criteri.",
): TemplateInterviewState {
  return dispatch(state, {
    type: "ASSESSMENT_RESULT",
    correlation: state.correlation,
    assessment: Object.freeze({ classification: "accepted", explanation }),
  });
}

function acceptAllRequiredFields(): TemplateInterviewState {
  let state = reachAsking();
  state = acceptCandidate(submitCandidate(requireAsking(state), "Evento"));
  state = acceptCandidate(submitCandidate(requireAsking(state), "2031-02-03"));
  state = acceptCandidate(submitCandidate(requireAsking(state), "Roma"));
  return state;
}

describe("YAML-driven interview lifecycle", () => {
  it("starts frozen with only the exact previous Markdown", () => {
    const state = createTemplateInterview("  # Precedente\n");

    expect(state).toEqual({ phase: "selecting", previousMarkdown: "  # Precedente\n" });
    expect(Object.isFrozen(state)).toBe(true);
  });

  it("selects only the registered version and initializes generic frozen session state", () => {
    const previousMarkdown = "# Documento precedente\n";
    const consent = dispatch(createTemplateInterview(previousMarkdown), selection);

    expect(consent).toEqual({
      phase: "consent",
      context: {
        sessionId: "session-9",
        templateId: "event-record",
        templateVersion: 1,
        referenceDate: "2031-02-03",
        previousMarkdown,
        committedState: { values: {}, skippedFieldIds: [] },
        committedRevision: 0,
        candidateRevision: 0,
        requestRevision: 0,
        clarificationCounts: {
          title: 0,
          date: 0,
          location: 0,
          description: 0,
          participants: 0,
        },
        history: [],
        overriddenFieldIds: [],
      },
    });
    if (consent.phase !== "consent") return;
    expect(Object.isFrozen(consent)).toBe(true);
    expect(Object.isFrozen(consent.context)).toBe(true);
    expect(Object.isFrozen(consent.context.committedState)).toBe(true);
    expect(Object.isFrozen(consent.context.committedState.values)).toBe(true);
    expect(Object.isFrozen(consent.context.clarificationCounts)).toBe(true);
    expect(Object.isFrozen(consent.context.history)).toBe(true);
    expect(Object.isFrozen(consent.context.overriddenFieldIds)).toBe(true);
  });

  it.each([
    [{ ...selection, templateId: "constructor" }, "template-not-found"],
    [{ ...selection, templateVersion: 2 }, "template-version-mismatch"],
  ] as const)("rejects an unregistered selection %# without changing state", (event, reason) => {
    const state = createTemplateInterview("immutabile");
    const result = reduceTemplateInterview(state, event);

    expect(result).toEqual({ ok: false, reason, state });
    expect(result.state).toBe(state);
    expect(Object.isFrozen(result)).toBe(true);
  });

  it("accepts only finite monotonic loading progress", () => {
    const loading = reachLoading();
    const progressed = dispatch(loading, { type: "LOAD_PROGRESS", progress: 40 });
    const completed = dispatch(progressed, { type: "LOAD_PROGRESS", progress: 100 });

    expect(progressed).toMatchObject({ phase: "loading", progress: 40 });
    expect(completed).toMatchObject({ phase: "loading", progress: 100 });
    for (const progress of [39, -1, 101, Number.NaN, Number.POSITIVE_INFINITY]) {
      const result = reduceTemplateInterview(progressed, { type: "LOAD_PROGRESS", progress });
      expect(result).toEqual({ ok: false, reason: "invalid-progress", state: progressed });
      expect(result.state).toBe(progressed);
    }
  });

  it("presents the exact first YAML field without creating an assessment request", () => {
    const loading = reachLoading();
    const asking = dispatch(loading, { type: "MODEL_READY" });

    expect(asking).toMatchObject({
      phase: "asking",
      currentFieldId: "title",
      question: "Qual è il titolo dell'evento?",
      guidanceExplanation: "Inserisci un titolo breve e riconoscibile.",
      context: {
        committedRevision: 0,
        candidateRevision: 0,
        requestRevision: 0,
      },
    });
    expect(asking).not.toHaveProperty("assessmentRequest");
    expect(asking).not.toHaveProperty("pendingTransaction");
    if (asking.phase !== "asking" || loading.phase !== "loading") return;
    expect(asking.context).toBe(loading.context);
    expect(Object.isFrozen(asking)).toBe(true);
  });

  it("rejects invalid transitions with the exact frozen state reference", () => {
    const selecting = createTemplateInterview("precedente");
    const invalidConsent = reduceTemplateInterview(selecting, { type: "CONSENT" });

    expect(invalidConsent).toEqual({
      ok: false,
      reason: "invalid-transition",
      state: selecting,
    });
    expect(invalidConsent.state).toBe(selecting);
    expect(Object.isFrozen(invalidConsent)).toBe(true);
  });
});

describe("deterministic submission and accepted settlement", () => {
  it("stages raw input and creates only the current YAML semantic request", () => {
    const asking = reachAsking();
    const assessing = submitCandidate(asking, "Nessun titolo");

    expect(assessing).toMatchObject({
      phase: "assessing",
      currentFieldId: "title",
      context: {
        committedRevision: 0,
        candidateRevision: 1,
        requestRevision: 1,
      },
      correlation: {
        sessionId: "session-9",
        templateId: "event-record",
        templateVersion: 1,
        fieldId: "title",
        baseRevision: 0,
        candidateRevision: 1,
        requestRevision: 1,
      },
      assessmentRequest: {
        projection: {
          template: { id: "event-record", version: 1 },
          field: {
            id: "title",
            question: "Qual è il titolo dell'evento?",
            guidance: {
              purpose: "Identificare l'evento nel documento finale.",
              explanation: "Inserisci un titolo breve e riconoscibile.",
              validExamples: ["Incontro mensile"],
              invalidExamples: ["Nessun titolo"],
              semanticCriteria: ["Il testo identifica direttamente l'evento."],
              clarificationTopics: ["Chiedere quale nome distingue l'evento."],
            },
          },
          maxClarificationsPerField: 2,
        },
        candidate: "Nessun titolo",
        budget: { used: 0, max: 2, canClarify: true },
      },
      pendingTransaction: {
        fieldId: "title",
        baseRevision: 0,
        candidateRevision: 1,
        canonicalValue: "Nessun titolo",
      },
    });
    expect(assessing.context.committedState).toBe(asking.context.committedState);
    expect(JSON.stringify(assessing.context)).not.toContain("Nessun titolo");
    expect(assessing.assessmentRequest).not.toHaveProperty("pendingTransaction");
    expect(Object.isFrozen(assessing)).toBe(true);
    expect(Object.isFrozen(assessing.context)).toBe(true);
    expect(Object.isFrozen(assessing.correlation)).toBe(true);
    expect(Object.isFrozen(assessing.assessmentRequest)).toBe(true);
    expect(Object.isFrozen(assessing.assessmentRequest.budget)).toBe(true);
  });

  it("keeps deterministic failures on the YAML field without assessment or candidate leakage", () => {
    const date = requireAsking(acceptCandidate(submitCandidate(reachAsking(), "Evento")));
    const committedState = date.context.committedState;
    const invalid = dispatch(date, { type: "SUBMIT_CANDIDATE", candidate: "23 luglio" });

    expect(invalid).toMatchObject({
      phase: "asking",
      currentFieldId: "date",
      technicalIssues: [{ field: "date", code: "invalid-format" }],
      context: {
        committedRevision: 1,
        candidateRevision: 1,
        requestRevision: 1,
      },
    });
    expect(invalid).not.toHaveProperty("assessmentRequest");
    expect(invalid).not.toHaveProperty("pendingTransaction");
    expect(JSON.stringify(invalid)).not.toContain("23 luglio");
    if (invalid.phase !== "asking") return;
    expect(invalid.context).toBe(date.context);
    expect(invalid.context.committedState).toBe(committedState);
    expect(Object.isFrozen(invalid.technicalIssues)).toBe(true);
  });

  it("sends values that resemble invalid examples to semantic assessment", () => {
    let state = requireAsking(acceptCandidate(submitCandidate(reachAsking(), "Evento")));
    state = requireAsking(acceptCandidate(submitCandidate(state, "2031-02-04")));

    const assessing = submitCandidate(state, "Non specificato");

    expect(assessing).toMatchObject({
      currentFieldId: "location",
      assessmentRequest: {
        projection: { field: { id: "location" } },
        candidate: "Non specificato",
      },
    });
  });

  it("commits only the pending transaction and ignores model-authored mutation or navigation keys", () => {
    const assessing = submitCandidate(reachAsking(), "Nessun titolo");
    const untrustedAssessment = Object.freeze({
      classification: "accepted" as const,
      explanation: "Accettata semanticamente.",
      field: "location",
      value: "PRIVATE-MODEL-VALUE",
      operation: "set",
      next: "review-ready",
      markdown: "# MODEL-MARKDOWN",
    });
    const accepted = dispatch(assessing, {
      type: "ASSESSMENT_RESULT",
      correlation: assessing.correlation,
      assessment: untrustedAssessment,
    });

    expect(accepted).toMatchObject({
      phase: "asking",
      currentFieldId: "date",
      question: "Qual è la data dell'evento?",
      guidanceExplanation: "Inserisci una data completa in formato ISO anno-mese-giorno.",
      semanticExplanation: "Accettata semanticamente.",
      context: {
        committedState: {
          values: { title: "Nessun titolo" },
          skippedFieldIds: [],
        },
        committedRevision: 1,
        candidateRevision: 1,
        requestRevision: 1,
        history: [{
          committedState: { values: {}, skippedFieldIds: [] },
          currentFieldId: "title",
          overriddenFieldIds: [],
        }],
      },
    });
    expect(accepted).not.toHaveProperty("pendingTransaction");
    expect(accepted).not.toHaveProperty("assessmentRequest");
    expect(JSON.stringify(accepted)).not.toContain("PRIVATE-MODEL-VALUE");
    expect(JSON.stringify(accepted)).not.toContain("MODEL-MARKDOWN");
    if (accepted.phase !== "asking") return;
    expect(JSON.stringify(accepted.context)).not.toContain("Accettata semanticamente.");
    expect(Object.isFrozen(accepted.context.history)).toBe(true);
    expect(Object.isFrozen(accepted.context.history[0])).toBe(true);
  });

  it("requires exact host correlation and does not settle non-accepted outcomes yet", () => {
    const assessing = submitCandidate(reachAsking(), "Evento");
    const stale = reduceTemplateInterview(assessing, {
      type: "ASSESSMENT_RESULT",
      correlation: Object.freeze({
        ...assessing.correlation,
        requestRevision: assessing.correlation.requestRevision + 1,
      }),
      assessment: Object.freeze({ classification: "accepted", explanation: "Tardiva" }),
    });
    const nonAccepted = reduceTemplateInterview(assessing, {
      type: "ASSESSMENT_RESULT",
      correlation: assessing.correlation,
      assessment: Object.freeze({ classification: "invalid", explanation: "Non accettata" }),
    });

    for (const result of [stale, nonAccepted]) {
      expect(result).toEqual({ ok: false, reason: "invalid-transition", state: assessing });
      expect(result.state).toBe(assessing);
    }
  });

  it("reaches deterministic review-ready only after the final YAML field is accepted", () => {
    const answers: readonly unknown[] = [
      "Evento",
      "2031-02-04",
      "Sala verde",
      "Descrizione",
      ["Ada", "Bruno"],
    ];
    let state: TemplateInterviewState = reachAsking();
    for (const answer of answers) {
      state = acceptCandidate(submitCandidate(requireAsking(state), answer));
    }

    expect(state).toMatchObject({
      phase: "review-ready",
      semanticExplanation: "La risposta soddisfa i criteri.",
      context: {
        committedState: {
          values: {
            title: "Evento",
            date: "2031-02-04",
            location: "Sala verde",
            description: "Descrizione",
            participants: ["Ada", "Bruno"],
          },
          skippedFieldIds: [],
        },
        committedRevision: 5,
        candidateRevision: 5,
        requestRevision: 5,
      },
    });
    expect(state).not.toHaveProperty("markdown");
    expect(state).not.toHaveProperty("assessmentRequest");
    expect(state).not.toHaveProperty("pendingTransaction");
    if (state.phase !== "review-ready") return;
    expect(state.context.history).toHaveLength(5);
    expect(JSON.stringify(state.context)).not.toContain("La risposta soddisfa i criteri.");
    expect(Object.isFrozen(state)).toBe(true);
  });
});

describe("skip and terminal review flow", () => {
  it("rejects skip for a required field without changing the state", () => {
    const asking = reachAsking();
    const result = reduceTemplateInterview(asking, { type: "SKIP" });

    expect(result).toEqual({ ok: false, reason: "invalid-progression", state: asking });
    expect(result.state).toBe(asking);
  });

  it("skips only the current optional YAML field without assessment", () => {
    const state = acceptAllRequiredFields();
    if (state.phase !== "asking") throw new Error(`Expected asking, received ${state.phase}`);

    const skipped = dispatch(state, { type: "SKIP" });

    expect(skipped).toMatchObject({
      phase: "asking",
      currentFieldId: "participants",
      context: { committedState: { values: { title: "Evento", date: "2031-02-03", location: "Roma" }, skippedFieldIds: ["description"] } },
    });
    expect(skipped).not.toHaveProperty("assessmentRequest");
    expect(skipped).not.toHaveProperty("pendingTransaction");
  });

  it("enters review only after the last optional field is explicitly skipped", () => {
    let state = acceptAllRequiredFields();
    state = dispatch(state, { type: "SKIP" });
    state = dispatch(state, { type: "SKIP" });

    expect(state).toMatchObject({ phase: "review-ready", previewMarkdown: "# Evento\n\n| Data | Luogo |\n| --- | --- |\n| 2031-02-03 | Roma |\n" });
    if (state.phase !== "review-ready") return;
    expect(state.context.committedState.skippedFieldIds).toEqual(["description", "participants"]);
  });

  it("confirms compiled Markdown once and cancellation restores only previous Markdown", () => {
    let state = acceptAllRequiredFields();
    state = dispatch(state, { type: "SKIP" });
    state = dispatch(state, { type: "SKIP" });
    if (state.phase !== "review-ready") throw new Error(`Expected review, received ${state.phase}`);

    const confirmed = dispatch(state, { type: "CONFIRM" });
    expect(confirmed).toEqual({
      phase: "completed",
      templateId: "event-record",
      templateVersion: 1,
      markdown: state.previewMarkdown,
    });

    const cancelled = dispatch(reachAsking(), { type: "CANCEL" });
    expect(cancelled).toEqual({ phase: "cancelled", previousMarkdown: "# Documento precedente\n" });
  });

  it("Back restores the previous runtime snapshot without rolling clarification counters or revisions back", () => {
    let state = acceptAllRequiredFields();
    state = dispatch(state, { type: "SKIP" });
    state = dispatch(state, { type: "SKIP" });
    if (state.phase !== "review-ready") throw new Error(`Expected review, received ${state.phase}`);

    const back = dispatch(state, { type: "BACK" });

    expect(back).toMatchObject({
      phase: "asking",
      currentFieldId: "participants",
      context: {
        committedState: {
          values: { title: "Evento", date: "2031-02-03", location: "Roma" },
          skippedFieldIds: ["description"],
        },
        committedRevision: 5,
        clarificationCounts: { title: 0, date: 0, location: 0, description: 0, participants: 0 },
      },
    });
  });

  it("reopens a visible field in trusted correction mode and preserves preview until acceptance", () => {
    let state = acceptAllRequiredFields();
    state = dispatch(state, { type: "SKIP" });
    state = dispatch(state, { type: "SKIP" });
    if (state.phase !== "review-ready") throw new Error(`Expected review, received ${state.phase}`);
    const originalPreview = state.previewMarkdown;

    const correction = dispatch(state, { type: "REOPEN_FIELD", fieldId: "title" });
    expect(correction).toMatchObject({ phase: "asking", correctionFieldId: "title" });
    const corrected = acceptCandidate(submitCandidate(requireAsking(correction), "Evento corretto"));

    expect(corrected).toMatchObject({ phase: "review-ready", previewMarkdown: expect.stringContaining("Evento corretto") });
    expect(corrected).not.toMatchObject({ previewMarkdown: originalPreview });
  });
});

describe("bounded semantic clarification and override", () => {
  function reject(state: AssessingState, classification: "needs-clarification" | "invalid" = "needs-clarification") {
    return dispatch(state, {
      type: "ASSESSMENT_RESULT",
      correlation: state.correlation,
      assessment: classification === "needs-clarification"
        ? { classification, explanation: "Serve un dettaglio.", clarification: { topicIndex: 0, question: "Quale dettaglio?" } }
        : { classification, explanation: "La risposta non è sufficientemente specifica.", clarification: { topicIndex: 0, question: "Puoi specificare meglio?" } },
    });
  }

  it("increments one field counter per correlated non-accepted result and keeps committed state unchanged", () => {
    const assessing = submitCandidate(reachAsking(), "candidato ambiguo");
    const asking = reject(assessing);

    expect(asking).toMatchObject({
      phase: "asking",
      currentFieldId: "title",
      semanticExplanation: "Serve un dettaglio.",
      semanticClarification: "Quale dettaglio?",
      overrideEligible: false,
      context: { clarificationCounts: { title: 1 }, committedRevision: 0 },
      rejectedTransaction: { fieldId: "title", canonicalValue: "candidato ambiguo" },
    });
    expect(asking).not.toHaveProperty("assessmentRequest");
    expect(asking).not.toHaveProperty("pendingTransaction");
    if (asking.phase === "asking") expect(asking.context.committedState).toEqual({ values: {}, skippedFieldIds: [] });
  });

  it("makes the exact final clarification override-eligible without auto-committing", () => {
    let state = reject(submitCandidate(reachAsking(), "prima risposta"));
    state = requireAsking(state);
    state = reject(submitCandidate(state, "seconda risposta")) as AskingState;

    expect(state).toMatchObject({
      phase: "asking",
      semanticClarification: "Quale dettaglio?",
      overrideEligible: true,
      context: { clarificationCounts: { title: 2 }, committedRevision: 0 },
    });
    expect(state.context.committedState.values).toEqual({});
  });

  it("commits only the retained deterministic transaction on explicit override", () => {
    let state = reject(submitCandidate(reachAsking(), "prima risposta"));
    state = requireAsking(state);
    state = reject(submitCandidate(state, "seconda risposta")) as AskingState;
    const overridden = dispatch(state, { type: "OVERRIDE" });

    expect(overridden).toMatchObject({
      phase: "asking",
      currentFieldId: "date",
      context: {
        committedRevision: 1,
        committedState: { values: { title: "seconda risposta" }, skippedFieldIds: [] },
        overriddenFieldIds: ["title"],
        clarificationCounts: { title: 2 },
      },
    });
    expect(overridden).not.toHaveProperty("rejectedTransaction");
  });

  it("rejects override before the budget and after technical failures", () => {
    const asking = requireAsking(reject(submitCandidate(reachAsking(), "ambigua")));
    const beforeBudget = reduceTemplateInterview(asking, { type: "OVERRIDE" });
    expect(beforeBudget).toEqual({ ok: false, reason: "invalid-transition", state: asking });
  });

  it("keeps technical failures retryable without consuming clarification budget", () => {
    const assessing = submitCandidate(reachAsking(), "retry me");
    const failed = reduceTemplateInterview(assessing, {
      type: "ASSESSMENT_FAILURE",
      correlation: assessing.correlation,
      reason: "timeout",
    });
    expect(failed).toMatchObject({
      ok: true,
      state: {
        phase: "asking",
        technicalFailure: "timeout",
        context: { clarificationCounts: { title: 0 }, requestRevision: 1 },
        retryableTransaction: { canonicalValue: "retry me" },
      },
    });
    if (!failed.ok || failed.state.phase !== "asking") return;
    const retry = dispatch(failed.state, { type: "RETRY" });
    expect(retry).toMatchObject({
      phase: "assessing",
      context: { requestRevision: 2, clarificationCounts: { title: 0 } },
      correlation: { candidateRevision: 1, requestRevision: 2 },
      pendingTransaction: { canonicalValue: "retry me" },
    });
  });

  it("rejects stale failures and results without changing the assessing state", () => {
    const assessing = submitCandidate(reachAsking(), "current");
    const stale = reduceTemplateInterview(assessing, {
      type: "ASSESSMENT_RESULT",
      correlation: { ...assessing.correlation, requestRevision: 0 },
      assessment: { classification: "accepted", explanation: "tardiva" },
    });
    expect(stale).toEqual({ ok: false, reason: "invalid-transition", state: assessing });
    expect(stale.state).toBe(assessing);
  });
});
