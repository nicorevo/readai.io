// ai-generated: Codex | human-reviewed: yes | date: 2026-07-23
import type {
  DocumentTemplate,
  FieldValidationMode,
  NormalizedFieldValue,
  ValidationIssue,
  ValidationResult,
} from "../templates";

export type EventRecordState = {
  title: string;
  date: string;
  location: string;
  description: string;
  participants: string[];
};

const VALIDATED_EVENT_RECORD: unique symbol = Symbol("validated-event-record");

export type ValidatedEventRecordState = Readonly<{
  title: string;
  date: string;
  location: string;
  description?: string;
  participants: readonly string[];
  [VALIDATED_EVENT_RECORD]: true;
}>;

const FIELD_IDS: ReadonlySet<string> = new Set([
  "title",
  "date",
  "location",
  "description",
  "participants",
]);

function isRecord(input: unknown): input is Record<string, unknown> {
  return typeof input === "object" && input !== null && !Array.isArray(input);
}

function isCanonicalDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return year > 0 && month >= 1 && month <= 12 && day >= 1 && day <= days[month - 1];
}

function invalid(field: string, code: ValidationIssue["code"]): ValidationResult<never> {
  return { ok: false, issues: [{ field, code }] };
}

function normalizeString(
  field: string,
  value: unknown,
  required: boolean,
): ValidationResult<string> {
  if (typeof value !== "string") {
    return invalid(field, value === undefined && required ? "required" : "invalid-type");
  }
  const normalized = value.trim();
  return required && !normalized ? invalid(field, "required") : { ok: true, value: normalized };
}

function normalizeParticipants(
  value: unknown,
  mode: FieldValidationMode,
): ValidationResult<string | readonly string[]> {
  if (mode === "item") return normalizeString("participants", value, true);
  if (!Array.isArray(value)) return invalid("participants", "invalid-type");

  const participants: string[] = [];
  for (const participant of value) {
    const result = normalizeString("participants", participant, true);
    if (!result.ok) return result;
    participants.push(result.value);
  }
  return { ok: true, value: participants };
}

function normalizeEventRecordField(
  fieldId: string,
  value: unknown,
  mode: FieldValidationMode,
): ValidationResult<NormalizedFieldValue> {
  if (!FIELD_IDS.has(fieldId)) return invalid(fieldId, "unknown-field");
  if (fieldId === "participants") return normalizeParticipants(value, mode);
  if (mode === "item") return invalid(fieldId, "invalid-type");
  if (fieldId === "date") {
    if (typeof value !== "string" || !isCanonicalDate(value)) {
      return invalid(fieldId, value === undefined || value === "" ? "required" : "invalid-date");
    }
    return { ok: true, value };
  }
  return normalizeString(fieldId, value, fieldId !== "description");
}

function validateEventRecord(input: unknown): ValidationResult<ValidatedEventRecordState> {
  if (!isRecord(input)) {
    return { ok: false, issues: [{ field: "$", code: "invalid-type" }] };
  }

  const issues: ValidationIssue[] = Object.keys(input)
    .filter((field) => !FIELD_IDS.has(field))
    .map((field) => ({ field, code: "unknown-field" }));
  const hasOwn = (field: string): boolean => Object.prototype.hasOwnProperty.call(input, field);
  const readString = (field: "title" | "date" | "location"): string => {
    const result = normalizeEventRecordField(field, hasOwn(field) ? input[field] : undefined, "set");
    if (!result.ok) {
      issues.push(...result.issues);
      return "";
    }
    return typeof result.value === "string" ? result.value : "";
  };

  const title = readString("title");
  const date = readString("date");
  const location = readString("location");

  const descriptionValue = hasOwn("description") ? input.description : undefined;
  const descriptionResult = descriptionValue === undefined
    ? { ok: true as const, value: "" }
    : normalizeEventRecordField("description", descriptionValue, "set");
  let description = "";
  if (!descriptionResult.ok) {
    issues.push(...descriptionResult.issues);
  } else if (typeof descriptionResult.value === "string") {
    description = descriptionResult.value;
  }

  const participantValue = hasOwn("participants") ? input.participants : [];
  const participantResult = normalizeEventRecordField("participants", participantValue, "set");
  let participants: readonly string[] = [];
  if (!participantResult.ok) {
    issues.push(...participantResult.issues);
  } else if (Array.isArray(participantResult.value)) {
    participants = [...participantResult.value];
  }

  if (issues.length > 0) return { ok: false, issues };

  const value: ValidatedEventRecordState = {
    title,
    date,
    location,
    ...(description ? { description } : {}),
    participants,
    [VALIDATED_EVENT_RECORD]: true,
  };
  Object.defineProperty(value, VALIDATED_EVENT_RECORD, { enumerable: false });
  return { ok: true, value };
}

const MARKDOWN_PUNCTUATION = /[\\`*{}\[\]()#+.!|<>:/_$~-]/g;

function escapeMarkdownText(value: string): string {
  return value
    .replace(/\r\n?|\n/g, " ")
    .replace(/&/g, "&amp;")
    .replace(MARKDOWN_PUNCTUATION, (character) => `&#${character.charCodeAt(0)};`);
}

function compileEventRecord(state: ValidatedEventRecordState): string {
  if (state[VALIDATED_EVENT_RECORD] !== true) {
    throw new TypeError("Expected validated event-record state");
  }
  const lines = [
    `# ${escapeMarkdownText(state.title)}`,
    "",
    "| Data | Luogo |",
    "| --- | --- |",
    `| ${state.date} | ${escapeMarkdownText(state.location)} |`,
  ];

  if (state.description) {
    lines.push("", "## Descrizione", "", escapeMarkdownText(state.description));
  }
  if (state.participants.length > 0) {
    lines.push("", "## Partecipanti", "");
    lines.push(...state.participants.map((participant) => `- ${escapeMarkdownText(participant)}`));
  }

  return `${lines.join("\n")}\n`;
}

export const eventRecordTemplate: DocumentTemplate<
  EventRecordState,
  ValidatedEventRecordState
> = {
  id: "event-record",
  version: 1,
  language: "it",
  title: "Scheda evento",
  description: "Raccoglie le informazioni essenziali di un evento.",
  fields: [
    { id: "title", kind: "string", required: true },
    { id: "date", kind: "date", required: true },
    { id: "location", kind: "string", required: true },
    { id: "description", kind: "string", required: false },
    { id: "participants", kind: "string-list", required: false },
  ],
  createInitialState: () => ({
    title: "",
    date: "",
    location: "",
    description: "",
    participants: [],
  }),
  normalizeFieldValue: normalizeEventRecordField,
  validate: validateEventRecord,
  compile: compileEventRecord,
};
