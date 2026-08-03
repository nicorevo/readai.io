// ai-generated: Codex | human-reviewed: yes | date: 2026-07-28
import type {
  DocumentTemplate,
  FieldValidationMode,
  NormalizedFieldValue,
  ValidationIssue,
  ValidationResult,
} from "../templates";
import { compileRuntimeMarkdown } from "../template-runtime/declarativeMarkdownCompiler";
import {
  createRuntimeState,
  setRuntimeFieldValue,
  type FieldRuntimeIssue,
  type RuntimeState,
} from "../template-runtime/declarativeFieldRuntime";
import { skipRuntimeField } from "../template-runtime/declarativeTemplateProgression";
import { viewValidatedTemplate } from "../template-runtime/validatedTemplateModel";
import type { EventRecordState } from "./demo";
import { eventRecordDeclarativeTemplate } from "./eventRecordDeclarative";

const VALIDATED_DECLARATIVE_EVENT: unique symbol = Symbol("validated-declarative-event-record");
const FIELD_IDS = ["title", "date", "location", "description", "participants"] as const;
type FieldId = typeof FIELD_IDS[number];
type DeclarativeValidatedEventRecordState = Readonly<{
  title: string;
  date: string;
  location: string;
  description?: string;
  participants: readonly string[];
  [VALIDATED_DECLARATIVE_EVENT]: true;
}>;

const model = viewValidatedTemplate(eventRecordDeclarativeTemplate);
const fields = Object.freeze(model.fields.map((field) => Object.freeze({
  id: field.id,
  kind: field.type as "string" | "date" | "string-list",
  required: field.required,
})));

function normalize(
  fieldId: string,
  value: unknown,
  mode: FieldValidationMode,
): ValidationResult<NormalizedFieldValue> {
  const result = setRuntimeFieldValue(
    eventRecordDeclarativeTemplate,
    createRuntimeState(),
    fieldId,
    value,
    { mode, referenceDate: "2000-01-01" },
  );
  if (!result.ok) return legacyFailure(result.issues[0]);
  const normalized = result.state.values[fieldId];
  if (mode === "item" && Array.isArray(normalized)) {
    return { ok: true, value: normalized[0] };
  }
  return { ok: true, value: normalized as string | readonly string[] };
}

function validate(input: unknown): ValidationResult<DeclarativeValidatedEventRecordState> {
  if (!isRecord(input)) return { ok: false, issues: [{ field: "$", code: "invalid-type" }] };
  const issues: ValidationIssue[] = Object.keys(input)
    .filter((field) => !FIELD_IDS.includes(field as FieldId))
    .map((field) => ({ field, code: "unknown-field" }));
  const own = (field: FieldId): boolean => Object.prototype.hasOwnProperty.call(input, field);
  const normalized = new Map<FieldId, NormalizedFieldValue>();

  for (const field of FIELD_IDS) {
    const optional = field === "description" || field === "participants";
    if (!optional && !own(field)) {
      issues.push({ field, code: "required" });
      continue;
    }
    const candidate = own(field) ? input[field] : optional ? (field === "participants" ? [] : "") : undefined;
    const result = normalize(field, candidate, "set");
    if (result.ok) normalized.set(field, result.value);
    else issues.push(...result.issues);
  }
  if (issues.length > 0) return { ok: false, issues };

  const description = normalized.get("description") as string;
  const value = {
    title: normalized.get("title") as string,
    date: normalized.get("date") as string,
    location: normalized.get("location") as string,
    ...(description ? { description } : {}),
    participants: Object.freeze([...(normalized.get("participants") as readonly string[])]),
    [VALIDATED_DECLARATIVE_EVENT]: true as const,
  };
  Object.defineProperty(value, VALIDATED_DECLARATIVE_EVENT, { enumerable: false });
  return { ok: true, value: Object.freeze(value) };
}

function compile(state: DeclarativeValidatedEventRecordState): string {
  if (state[VALIDATED_DECLARATIVE_EVENT] !== true) {
    throw new TypeError("Expected validated event-record state");
  }
  let runtime = createRuntimeState();
  runtime = set(runtime, "title", state.title);
  runtime = set(runtime, "date", state.date);
  runtime = set(runtime, "location", state.location);
  runtime = state.description ? set(runtime, "description", state.description) : skip(runtime, "description");
  runtime = state.participants.length > 0
    ? set(runtime, "participants", state.participants)
    : skip(runtime, "participants");
  const compiled = compileRuntimeMarkdown(eventRecordDeclarativeTemplate, runtime);
  if (!compiled.ok) throw new TypeError("Expected complete event-record state");
  return compiled.markdown;
}

function set(state: RuntimeState, field: string, value: unknown): RuntimeState {
  const result = setRuntimeFieldValue(eventRecordDeclarativeTemplate, state, field, value, {
    mode: "set",
    referenceDate: "2000-01-01",
  });
  if (!result.ok) throw new TypeError("Expected normalized event-record state");
  return result.state;
}

function skip(state: RuntimeState, field: string): RuntimeState {
  const result = skipRuntimeField(eventRecordDeclarativeTemplate, state, field);
  if (!result.ok) throw new TypeError("Expected optional event-record field");
  return result.state;
}

function legacyFailure(issue: FieldRuntimeIssue | undefined): ValidationResult<never> {
  const field = issue?.field ?? "$";
  let code: ValidationIssue["code"] = "invalid-type";
  if (issue?.code === "unknown-field") code = "unknown-field";
  else if (issue?.code === "required" || (field === "participants" && issue?.code === "too-short")) {
    code = "required";
  } else if (field === "date") code = "invalid-date";
  return { ok: false, issues: [{ field, code }] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export const eventRecordDeclarativeAdapter: DocumentTemplate<
  EventRecordState,
  DeclarativeValidatedEventRecordState
> = Object.freeze({
  id: model.template.id,
  version: model.template.version,
  language: "it",
  title: model.template.title,
  description: model.template.purpose,
  fields,
  createInitialState: () => ({
    title: "",
    date: "",
    location: "",
    description: "",
    participants: [],
  }),
  normalizeFieldValue: normalize,
  validate,
  compile,
});
