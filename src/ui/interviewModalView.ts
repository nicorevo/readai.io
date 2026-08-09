// ai-generated: Codex | human-reviewed: yes | date: 2026-07-23
import { getTemplate, listTemplates } from "../lib/templates";
import type { FieldRuntimeIssue } from "../lib/template-runtime/declarativeFieldRuntime";
import type { RuntimeValue } from "../lib/template-runtime/declarativeFieldRuntime";
import type { TemplateFieldModel } from "../lib/template-runtime/validatedTemplateModel";

export type DeclarativeFieldViewModel = Readonly<{
  field: TemplateFieldModel;
  candidate?: RuntimeValue;
  canSkip: boolean;
  technicalIssues?: readonly FieldRuntimeIssue[];
  semanticExplanation?: string;
  semanticClarification?: string;
  busy?: boolean;
  overrideEligible?: boolean;
  onSubmit(candidate: unknown): void;
  onSkip(): void;
  onOverride?(): void;
  onRetry?(): void;
}>;

export function renderDeclarativeField(model: DeclarativeFieldViewModel): HTMLElement {
  const section = document.createElement("section");
  section.className = "declarative-field";
  const question = document.createElement("h3");
  question.textContent = model.field.question;
  const help = document.createElement("p");
  help.className = "declarative-field-help";
  help.textContent = model.field.help ?? model.field.guidance.explanation;
  section.append(question, help);
  if (model.technicalIssues?.length) {
    const technical = document.createElement("p");
    technical.className = "declarative-field-technical";
    technical.setAttribute("role", "status");
    technical.textContent = "Controlla la risposta e riprova.";
    section.append(technical);
  }
  const form = document.createElement("form");
  const label = document.createElement("label");
  label.textContent = "Risposta";
  const control = createCandidateControl(model.field, model.candidate);
  control.disabled = Boolean(model.busy);
  label.htmlFor = control.id;
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.textContent = "Continua";
  submit.disabled = Boolean(model.busy);
  form.append(label, control, submit);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    model.onSubmit(readCandidate(model.field, control));
  });
  section.append(form);
  if (model.semanticExplanation) {
    const explanation = document.createElement("p");
    explanation.className = "declarative-field-semantic-explanation";
    explanation.textContent = model.semanticExplanation;
    section.append(explanation);
  }
  if (model.semanticClarification) {
    const clarification = document.createElement("p");
    clarification.className = "declarative-field-clarification";
    clarification.setAttribute("aria-live", "polite");
    clarification.textContent = model.semanticClarification;
    section.append(clarification);
  }
  if (model.busy) {
    const busy = document.createElement("p");
    busy.className = "declarative-field-busy";
    busy.setAttribute("aria-live", "polite");
    busy.textContent = "Elaborazione della risposta…";
    section.append(busy);
  }
  if (model.canSkip) {
    const skip = document.createElement("button");
    skip.type = "button";
    skip.dataset.action = "skip";
    skip.textContent = "Salta";
    skip.addEventListener("click", model.onSkip);
    section.append(skip);
  }
  if (model.overrideEligible && model.onOverride) {
    const override = document.createElement("button");
    override.type = "button"; override.dataset.action = "override";
    override.textContent = "Usa comunque questa risposta";
    override.addEventListener("click", model.onOverride); section.append(override);
  }
  return section;
}

export function renderDeclarativeListField(model: DeclarativeFieldViewModel): HTMLElement {
  if (model.field.type !== "string-list") return renderDeclarativeField(model);
  const section = document.createElement("section");
  section.className = "declarative-field declarative-list-field";
  const question = document.createElement("h3"); question.textContent = model.field.question;
  const help = document.createElement("p"); help.textContent = model.field.help ?? model.field.guidance.explanation;
  const form = document.createElement("form");
  const rows = document.createElement("div"); rows.className = "declarative-list-rows";
  const initial = Array.isArray(model.candidate) ? [...model.candidate] : [""];
  const addRow = (value: string) => {
    const row = document.createElement("div"); row.className = "declarative-list-row";
    const input = document.createElement("input"); input.type = "text"; input.value = value; input.name = "item";
    input.setAttribute("aria-label", `Elemento ${rows.children.length + 1}`);
    const remove = document.createElement("button"); remove.type = "button"; remove.textContent = "Rimuovi";
    remove.setAttribute("aria-label", `Rimuovi elemento ${rows.children.length + 1}`);
    remove.addEventListener("click", () => { row.remove(); [...rows.querySelectorAll<HTMLInputElement>("input[name='item']")].forEach((item, index) => item.setAttribute("aria-label", `Elemento ${index + 1}`)); updateAddAvailability(); }); row.append(input, remove); rows.append(row);
  };
  initial.forEach(addRow);
  const add = document.createElement("button"); add.type = "button"; add.textContent = "Aggiungi";
  const maxItems = model.field.validation.maxItems ?? Number.MAX_SAFE_INTEGER;
  const updateAddAvailability = () => { add.disabled = rows.children.length >= maxItems; };
  add.addEventListener("click", () => { addRow(""); updateAddAvailability(); });
  updateAddAvailability();
  const submit = document.createElement("button"); submit.type = "submit"; submit.textContent = "Continua";
  form.append(rows, add, submit);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    model.onSubmit(Object.freeze([...rows.querySelectorAll<HTMLInputElement>("input[name='item']")].map((input) => input.value)));
  });
  section.append(question, help, form);
  if (model.canSkip) {
    const skip = document.createElement("button"); skip.type = "button"; skip.textContent = "Salta"; skip.dataset.action = "skip";
    skip.addEventListener("click", model.onSkip); section.append(skip);
  }
  return section;
}

export function renderDeclarativeReviewValue(value: RuntimeValue | undefined): HTMLElement {
  const output = document.createElement("span");
  if (value === undefined) output.textContent = "—";
  else if (Array.isArray(value)) output.textContent = value.join(", ");
  else if (typeof value === "boolean") output.textContent = value ? "Sì" : "No";
  else output.textContent = String(value);
  return output;
}

function createCandidateControl(field: TemplateFieldModel, candidate: RuntimeValue | undefined): HTMLInputElement | HTMLSelectElement {
  const id = `declarative-field-${field.id}`;
  if (field.type === "enum" || field.type === "boolean") {
    const select = document.createElement("select");
    select.id = id;
    const values = field.type === "enum"
      ? field.validation.options ?? []
      : [...(field.validation.trueValues ?? []).map(() => "true"), ...(field.validation.falseValues ?? []).map(() => "false")];
    for (const value of values) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = field.type === "boolean" ? (value === "true" ? field.validation.trueValues?.[0] ?? "Sì" : field.validation.falseValues?.[0] ?? "No") : value;
      select.append(option);
    }
    if (candidate !== undefined) select.value = field.type === "boolean" ? String(candidate) : String(candidate);
    return select;
  }
  const input = document.createElement("input");
  input.id = id;
  input.type = "text";
  input.value = typeof candidate === "string" || typeof candidate === "number" ? String(candidate) : "";
  if (field.type === "date") input.inputMode = "numeric";
  if (field.type === "integer" || field.type === "decimal") input.inputMode = "decimal";
  return input;
}

function readCandidate(field: TemplateFieldModel, control: HTMLInputElement | HTMLSelectElement): unknown {
  if (field.type === "boolean") return control.value === "true";
  return control.value;
}

type ReviewField = Readonly<{ id: string; value: string | readonly string[]; editable: boolean }>;
export type ModalViewPhase =
  | { kind: "select"; capability: "checking" | "supported" | "unsupported"; selected: string }
  | { kind: "consent"; templateId: string }
  | { kind: "loading"; progress: number; text: string }
  | { kind: "asking"; question: string; canGoBack: boolean; busy?: boolean }
  | { kind: "error"; message: string }
  | { kind: "review"; templateId: string; fields: readonly ReviewField[] };

export type ModalViewActions = Readonly<{
  select(id: string): void; continue(): void; consent(): void; cancel(): void;
  answer(value: string): void; back(): void; retry(): void; reopen(field: string): void; confirm(): void;
}>;

export function createInterviewModalView(actions: ModalViewActions) {
  const dialog = document.createElement("dialog");
  dialog.className = "interview-modal";
  dialog.setAttribute("aria-labelledby", "interview-modal-title");
  dialog.setAttribute("aria-describedby", "interview-modal-description");
  const title = document.createElement("h2"); title.id = "interview-modal-title";
  const description = document.createElement("p"); description.id = "interview-modal-description";
  description.textContent = "Crea un documento con un’intervista locale e guidata.";
  const status = document.createElement("p"); status.className = "interview-modal-status";
  status.setAttribute("aria-live", "polite");
  const body = document.createElement("div"); body.className = "interview-modal-body";
  const footer = document.createElement("div"); footer.className = "interview-modal-actions";
  dialog.append(title, description, status, body, footer);

  const button = (label: string, action: string, run: () => void) => {
    const value = document.createElement("button"); value.type = "button"; value.textContent = label;
    value.dataset.action = action; value.addEventListener("click", run); return value;
  };
  function render(phase: ModalViewPhase) {
    title.textContent = phase.kind === "review" ? "Rivedi il documento" : "Compilazione guidata";
    body.replaceChildren(); footer.replaceChildren(); dialog.removeAttribute("aria-busy"); dialog.removeAttribute("role");
    if (phase.kind === "select") {
      const label = document.createElement("label"); label.textContent = "Tipo di documento";
      const select = document.createElement("select"); select.id = "interview-template"; label.htmlFor = select.id;
      const placeholder = document.createElement("option"); placeholder.value = ""; placeholder.textContent = "Seleziona un template";
      select.append(placeholder);
      for (const template of listTemplates()) { const option = document.createElement("option"); option.value = template.id; option.textContent = template.title; select.append(option); }
      select.value = phase.selected; select.addEventListener("change", () => actions.select(select.value)); body.append(label, select);
      status.textContent = phase.capability === "checking" ? "Verifica WebGPU…" : phase.capability === "supported" ? "WebGPU disponibile" : "WebGPU non disponibile in questo browser.";
      const next = button("Continua", "continue", actions.continue); next.disabled = phase.capability !== "supported" || !phase.selected;
      footer.append(button("Annulla", "cancel", actions.cancel), next); select.focus(); return;
    }
    if (phase.kind === "consent") {
      const copy = document.createElement("p"); copy.textContent = `${getTemplate(phase.templateId)?.title ?? "Documento"}: elaborazione locale con un modello WebGPU di dimensioni elevate. Gli artefatti pubblici possono essere memorizzati; le risposte restano solo in memoria.`;
      body.append(copy); status.textContent = "Consenso richiesto";
      footer.append(button("Annulla", "cancel", actions.cancel), button("Acconsento e scarica", "consent", actions.consent));
      (footer.lastElementChild as HTMLElement)?.focus(); return;
    }
    if (phase.kind === "loading") {
      dialog.setAttribute("aria-busy", "true"); const progress = document.createElement("progress"); progress.max = 100; progress.value = phase.progress; progress.setAttribute("aria-label", "Caricamento modello"); body.append(progress);
      status.textContent = `${phase.text} (${phase.progress}%)`; footer.append(button("Annulla", "cancel", actions.cancel)); return;
    }
    if (phase.kind === "asking") {
      if (phase.busy) dialog.setAttribute("aria-busy", "true");
      const question = document.createElement("p"); question.textContent = phase.question;
      const form = document.createElement("form"); const label = document.createElement("label"); label.htmlFor = "interview-answer"; label.textContent = "Risposta";
      const input = document.createElement("input"); input.id = "interview-answer"; input.name = "answer"; input.autocomplete = "off"; input.disabled = Boolean(phase.busy);
      const submit = document.createElement("button"); submit.type = "submit"; submit.textContent = "Continua"; submit.disabled = Boolean(phase.busy);
      form.append(label, input, submit); form.addEventListener("submit", (event) => { event.preventDefault(); if (!input.value.trim()) { status.textContent = "Inserisci una risposta."; input.focus(); return; } actions.answer(input.value); });
      body.append(question, form); status.textContent = phase.busy ? "Elaborazione della risposta…" : "Rispondi alla domanda";
      if (phase.canGoBack && !phase.busy) footer.append(button("Indietro", "back", actions.back)); footer.append(button("Annulla", "cancel", actions.cancel)); input.focus(); return;
    }
    if (phase.kind === "error") {
      dialog.setAttribute("role", "alert"); status.textContent = phase.message;
      footer.append(button("Annulla", "cancel", actions.cancel), button("Riprova", "retry", actions.retry)); (footer.lastElementChild as HTMLElement)?.focus(); return;
    }
    const template = getTemplate(phase.templateId); const name = document.createElement("p"); name.textContent = template?.title ?? "Documento";
    const list = document.createElement("dl");
    for (const field of phase.fields) { const term = document.createElement("dt"); term.textContent = field.id; const detail = document.createElement("dd");
      if (Array.isArray(field.value)) { const values = document.createElement("ul"); for (const item of field.value) { const li = document.createElement("li"); li.textContent = item; values.append(li); } detail.append(values); } else detail.textContent = field.value as string || "—";
      if (field.editable) { const edit = button("Modifica", "reopen", () => actions.reopen(field.id)); edit.dataset.field = field.id; detail.append(edit); } list.append(term, detail); }
    body.append(name, list); status.textContent = "Controlla i dati raccolti";
    footer.append(button("Annulla", "cancel", actions.cancel), button("Conferma documento", "confirm", actions.confirm));
  }
  dialog.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return; const controls = [...dialog.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), select:not(:disabled)")];
    if (!controls.length) return; const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
  return { dialog, render, clear: () => { body.replaceChildren(); footer.replaceChildren(); status.textContent = ""; }, open: () => typeof dialog.showModal === "function" ? dialog.showModal() : dialog.setAttribute("open", ""), close: () => typeof dialog.close === "function" ? dialog.close() : dialog.removeAttribute("open") };
}
