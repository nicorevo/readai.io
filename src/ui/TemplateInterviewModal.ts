// ai-generated: Codex | human-reviewed: yes | date: 2026-07-31
import {
  createTemplateInterview,
  reduceTemplateInterview,
  type TemplateInterviewState,
} from "../lib/templateInterview";
import type { SemanticAssessmentPort } from "../lib/semanticAssessment";
import type { ModelLoadProgress } from "../llm/webLlmService";
import { getTemplateDefinition, listTemplateDefinitions } from "../lib/templates";
import type { TemplateDefinitionRegistry } from "../lib/templateRegistry";
import { viewValidatedTemplate } from "../lib/template-runtime/validatedTemplateModel";
import { renderDeclarativeField, renderDeclarativeListField } from "./interviewModalView";

type SemanticAdapter = SemanticAssessmentPort & {
  load(onProgress: (progress: ModelLoadProgress) => void, signal?: AbortSignal): Promise<{ ok: true } | { ok: false; reason: string }>;
};
export type TemplateInterviewModalOptions = Readonly<{
  adapter?: SemanticAdapter;
  checkCapability?(): Promise<boolean>;
  onPreview?(markdown: string): void;
  onComplete(value: { templateId: string; templateVersion: number; markdown: string }): void;
  onCancel(previousMarkdown: string): void;
  templateRegistry?: TemplateDefinitionRegistry;
}>;

export function createTemplateInterviewModal(options: TemplateInterviewModalOptions) {
  const templateRegistry = options.templateRegistry ?? Object.freeze({
    get: getTemplateDefinition,
    list: listTemplateDefinitions,
  });
  const dialog = document.createElement("dialog"); dialog.className = "interview-modal";
  const title = document.createElement("h2"); title.textContent = "Compilazione guidata";
  const body = document.createElement("div"); body.className = "interview-modal-body";
  const status = document.createElement("p"); status.setAttribute("aria-live", "polite");
  dialog.append(title, status, body);
  dialog.addEventListener("cancel", (event) => { event.preventDefault(); cancel(); });
  let state: TemplateInterviewState = createTemplateInterview("", templateRegistry.get);
  let selected = ""; let active = false; let session = 0; let controller: AbortController | undefined; let capability = options.adapter ? "Verifica WebGPU…" : "Compilazione locale";
  const deterministic = !options.adapter;
  const dispatch = (event: Parameters<typeof reduceTemplateInterview>[1]) => {
    const result = reduceTemplateInterview(state, event); if (result.ok) state = result.state; return result;
  };
  const button = (text: string, run: () => void, action?: string) => { const value = document.createElement("button"); value.type = "button"; value.textContent = text; if (action) value.dataset.action = action; value.addEventListener("click", run); return value; };
  function render() {
    body.replaceChildren();
    if (state.phase === "selecting") {
      const select = document.createElement("select"); const placeholder = document.createElement("option"); placeholder.value = ""; placeholder.textContent = "Seleziona un template"; select.append(placeholder);
      for (const definition of templateRegistry.list()) { const model = viewValidatedTemplate(definition); const option = document.createElement("option"); option.value = model.template.id; option.textContent = model.template.title; select.append(option); }
      select.value = selected; select.addEventListener("change", () => { selected = select.value; });
      body.append(select, button("Continua", () => { const definition = templateRegistry.get(selected); const model = definition && viewValidatedTemplate(definition); if (definition && model && dispatch({ type: "SELECT_TEMPLATE", templateId: selected, templateVersion: model.template.version, sessionId: `session-${session}`, referenceDate: new Date().toISOString().slice(0, 10) }).ok) { if (deterministic) { dispatch({ type: "CONSENT" }); dispatch({ type: "MODEL_READY" }); } render(); } }, "continue"), button("Annulla", cancel, "cancel")); status.textContent = capability; return;
    }
    if (state.phase === "consent") { body.append(document.createTextNode("Il modello viene eseguito localmente."), button("Acconsento", () => { dispatch({ type: "CONSENT" }); render(); void load(); }, "consent"), button("Annulla", cancel, "cancel")); status.textContent = "Consenso richiesto"; return; }
    if (state.phase === "loading") { status.textContent = `Caricamento modello (${state.progress}%)`; body.append(button("Annulla", cancel, "cancel")); return; }
    if (state.phase === "asking") {
      const asking = state;
      const definition = templateRegistry.get(asking.context.templateId); const field = definition && viewValidatedTemplate(definition).fields.find(({ id }) => id === asking.currentFieldId);
      if (!field) return;
      const fieldView = field.type === "string-list" ? renderDeclarativeListField : renderDeclarativeField;
      body.append(fieldView({ field, canSkip: asking.canSkip, technicalIssues: asking.technicalIssues, semanticExplanation: asking.semanticExplanation, semanticClarification: asking.semanticClarification, overrideEligible: asking.overrideEligible, onSubmit: submit, onSkip: () => settle({ type: "SKIP" }), onOverride: () => settle({ type: "OVERRIDE" }) }));
      if (asking.technicalFailure) body.append(button("Riprova", () => settle({ type: "RETRY" }), "retry"));
      if (asking.context.history.length > 0) body.append(button("Indietro", () => settle({ type: "BACK" }), "back"));
      body.append(button("Annulla", cancel, "cancel")); status.textContent = asking.technicalFailure ? "Operazione non riuscita" : "Rispondi alla domanda"; return;
    }
    if (state.phase === "review-ready") { options.onPreview?.(state.previewMarkdown); status.textContent = "Controlla il documento"; const preview = document.createElement("pre"); preview.textContent = state.previewMarkdown; body.append(preview); for (const field of viewValidatedTemplate(templateRegistry.get(state.context.templateId)!).fields) { if (Object.prototype.hasOwnProperty.call(state.context.committedState.values, field.id)) body.append(button(`Modifica ${field.id}`, () => settle({ type: "REOPEN_FIELD", fieldId: field.id }), "reopen")); } body.append(button("Conferma", () => settle({ type: "CONFIRM" }), "confirm"), button("Annulla", cancel, "cancel")); return; }
    if (state.phase === "completed") { active = false; close(); options.onComplete(state); return; }
    if (state.phase === "cancelled") { active = false; close(); options.onCancel(state.previousMarkdown); }
  }
  function settle(event: Parameters<typeof reduceTemplateInterview>[1]) { if (dispatch(event).ok) { render(); if (deterministic && state.phase === "assessing") { const assessing = state; if (dispatch({ type: "ASSESSMENT_RESULT", correlation: assessing.correlation, assessment: { classification: "accepted", explanation: "Risposta valida." } }).ok) render(); } else if (state.phase === "assessing") void assess(state); } }
  function submit(candidate: unknown) { settle({ type: "SUBMIT_CANDIDATE", candidate }); }
  async function load() {
    if (!options.adapter) return;
    const current = session; const result = await options.adapter.load(({ progress, text }) => { if (active && current === session && state.phase === "loading") { dispatch({ type: "LOAD_PROGRESS", progress: Math.round(progress * 100) }); status.textContent = text; } }, controller?.signal);
    if (!active || current !== session || state.phase !== "loading") return; if (result.ok) { dispatch({ type: "MODEL_READY" }); render(); } else { status.textContent = "Impossibile caricare il modello."; }
  }
  async function assess(assessing: Extract<TemplateInterviewState, { phase: "assessing" }>) {
    if (!options.adapter) return;
    const current = session; const result = await options.adapter.assess(assessing.assessmentRequest, controller?.signal);
    if (!active || current !== session || state !== assessing) return;
    if (result.ok) settle({ type: "ASSESSMENT_RESULT", correlation: assessing.correlation, assessment: result.assessment });
    else settle({ type: "ASSESSMENT_FAILURE", correlation: assessing.correlation, reason: result.reason });
  }
  function close() { if (typeof dialog.close === "function" && dialog.open) dialog.close(); else dialog.removeAttribute("open"); }
  function open(previousMarkdown: string) { active = true; session += 1; capability = deterministic ? "Compilazione locale" : "Verifica WebGPU…"; controller = new AbortController(); state = createTemplateInterview(previousMarkdown, templateRegistry.get); if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", ""); if (options.checkCapability) void options.checkCapability().then((supported) => { if (active) { capability = supported ? "WebGPU disponibile" : "WebGPU non disponibile"; render(); } }); render(); }
  function cancel() { if (!active) return; controller?.abort(); settle({ type: "CANCEL" }); }
  return Object.freeze({ element: dialog, open, cancel, render });
}
