// ai-generated: Codex | human-reviewed: yes | date: 2026-07-28
import type { ValidatedTemplateStructure } from "./templateSchemaBoundary";
import { viewValidatedTemplate, type TemplateFieldModel } from "./validatedTemplateModel";

export type RuntimeValue = string | boolean | number | readonly string[];
export type RuntimeState = Readonly<{
  values: Readonly<Record<string, RuntimeValue>>;
  skippedFieldIds: readonly string[];
}>;
export type FieldRuntimeIssueCode =
  | "unknown-field" | "invalid-type" | "invalid-format" | "required"
  | "too-short" | "too-long" | "too-few-items" | "too-many-items"
  | "out-of-range" | "too-many-decimals" | "invalid-option" | "rule-violation";
export type FieldRuntimeIssue = Readonly<{ field: string; code: FieldRuntimeIssueCode }>;
export type SetFieldOptions = Readonly<{ mode: "set" | "item"; referenceDate: string }>;
export type SetFieldResult =
  | Readonly<{ ok: true; state: RuntimeState }>
  | Readonly<{ ok: false; issues: readonly FieldRuntimeIssue[] }>;

export function createRuntimeState(): RuntimeState {
  return freezeState({}, []);
}

export function setRuntimeFieldValue(
  validated: ValidatedTemplateStructure,
  state: RuntimeState,
  fieldId: string,
  candidate: unknown,
  options: SetFieldOptions,
): SetFieldResult {
  const field = viewValidatedTemplate(validated).fields.find(({ id }) => id === fieldId);
  if (!field) return failure(fieldId, "unknown-field");
  if (options.mode === "item" && field.type !== "string-list") {
    return failure(fieldId, "invalid-type");
  }

  const normalized = normalizeField(field, candidate, options);
  if (!normalized.ok) return normalized;
  let value = normalized.value;
  if (field.type === "string-list" && options.mode === "item") {
    const existing = state.values[fieldId];
    const items = Array.isArray(existing) ? existing : [];
    if (items.length + 1 > (field.validation.maxItems ?? Number.MAX_SAFE_INTEGER)) {
      return failure(field.id, "too-many-items");
    }
    value = Object.freeze([...items, value as string]);
  }
  const values = { ...state.values, [fieldId]: value };
  const next = freezeState(values, state.skippedFieldIds.filter((id) => id !== fieldId));
  return Object.freeze({ ok: true, state: next });
}

type Normalized =
  | Readonly<{ ok: true; value: RuntimeValue }>
  | Readonly<{ ok: false; issues: readonly FieldRuntimeIssue[] }>;

function normalizeField(
  field: TemplateFieldModel,
  candidate: unknown,
  options: SetFieldOptions,
): Normalized {
  if (field.type === "string") return normalizeString(field, candidate);
  if (field.type === "date") return normalizeDate(field, candidate, options.referenceDate);
  if (field.type === "enum") return normalizeEnum(field, candidate);
  if (field.type === "string-list") return normalizeStringList(field, candidate, options.mode);
  if (field.type === "boolean") return normalizeBoolean(field, candidate);
  if (field.type === "integer") return normalizeInteger(field, candidate);
  return normalizeDecimal(field, candidate);
}

function normalizeString(field: TemplateFieldModel, candidate: unknown): Normalized {
  if (typeof candidate !== "string") return failure(field.id, "invalid-type");
  const value = field.validation.trim ? candidate.trim() : candidate;
  if (field.required && value.length === 0) return failure(field.id, "required");
  if (value.length < (field.validation.minLength ?? 0)) return failure(field.id, "too-short");
  if (value.length > (field.validation.maxLength ?? Number.MAX_SAFE_INTEGER)) {
    return failure(field.id, "too-long");
  }
  return Object.freeze({ ok: true, value });
}

function normalizeDate(
  field: TemplateFieldModel,
  candidate: unknown,
  referenceDate: string,
): Normalized {
  if (typeof candidate !== "string") return failure(field.id, "invalid-type");
  const value = candidate.trim();
  if (field.required && value.length === 0) return failure(field.id, "required");
  const formats = field.validation.inputFormats ?? [];
  if (formats.includes("iso-date") && isIsoDate(value)) return success(value);
  if (formats.includes("it-day-month-year")) {
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
    if (match) {
      const iso = `${match[3]}-${match[2]}-${match[1]}`;
      if (isIsoDate(iso)) return success(iso);
    }
  }
  if (formats.includes("it-relative-date") && isIsoDate(referenceDate)) {
    const relative = value.normalize("NFKC").toLocaleLowerCase("it-IT");
    if (relative === "oggi") return success(referenceDate);
    if (relative === "domani") {
      const tomorrow = addCivilDay(referenceDate);
      if (isIsoDate(tomorrow)) return success(tomorrow);
    }
  }
  return failure(field.id, "invalid-format");
}

function normalizeEnum(field: TemplateFieldModel, candidate: unknown): Normalized {
  if (typeof candidate !== "string") return failure(field.id, "invalid-type");
  const value = candidate.trim();
  if (field.required && value.length === 0) return failure(field.id, "required");
  const options = field.validation.options ?? [];
  const match = field.validation.caseSensitive
    ? options.find((option) => option === value)
    : options.find((option) => fold(option) === fold(value));
  return match === undefined ? failure(field.id, "invalid-option") : success(match);
}

function normalizeStringList(
  field: TemplateFieldModel,
  candidate: unknown,
  mode: SetFieldOptions["mode"],
): Normalized {
  if (mode === "item") return normalizeListItem(field, candidate);
  if (!Array.isArray(candidate)) return failure(field.id, "invalid-type");
  if (candidate.length < (field.validation.minItems ?? 0)) return failure(field.id, "too-few-items");
  if (candidate.length > (field.validation.maxItems ?? Number.MAX_SAFE_INTEGER)) {
    return failure(field.id, "too-many-items");
  }
  const values: string[] = [];
  for (const item of candidate) {
    const normalized = normalizeListItem(field, item);
    if (!normalized.ok) return normalized;
    values.push(normalized.value as string);
  }
  return success(Object.freeze(values));
}

function normalizeListItem(field: TemplateFieldModel, candidate: unknown): Normalized {
  if (typeof candidate !== "string") return failure(field.id, "invalid-type");
  const value = field.validation.trimItems ? candidate.trim() : candidate;
  if (value.length < (field.validation.minItemLength ?? 0)) return failure(field.id, "too-short");
  if (value.length > (field.validation.maxItemLength ?? Number.MAX_SAFE_INTEGER)) {
    return failure(field.id, "too-long");
  }
  return success(value);
}

function normalizeBoolean(field: TemplateFieldModel, candidate: unknown): Normalized {
  if (typeof candidate === "boolean") return success(candidate);
  if (typeof candidate !== "string") return failure(field.id, "invalid-type");
  const value = fold(candidate);
  if ((field.validation.trueValues ?? []).some((label) => fold(label) === value)) return success(true);
  if ((field.validation.falseValues ?? []).some((label) => fold(label) === value)) return success(false);
  return failure(field.id, "invalid-option");
}

function normalizeInteger(field: TemplateFieldModel, candidate: unknown): Normalized {
  if (typeof candidate !== "string" && typeof candidate !== "number") {
    return failure(field.id, "invalid-type");
  }
  if (typeof candidate === "number" && !Number.isSafeInteger(candidate)) {
    return failure(field.id, "invalid-type");
  }
  const text = typeof candidate === "string" ? candidate.trim() : String(candidate);
  if (!/^-?(?:0|[1-9]\d*)$/.test(text)) return failure(field.id, "invalid-format");
  const value = Number(text);
  if (!Number.isSafeInteger(value)) return failure(field.id, "out-of-range");
  return withinBounds(field, value);
}

function normalizeDecimal(field: TemplateFieldModel, candidate: unknown): Normalized {
  if (typeof candidate !== "string" && typeof candidate !== "number") {
    return failure(field.id, "invalid-type");
  }
  if (typeof candidate === "number" && !Number.isFinite(candidate)) {
    return failure(field.id, "invalid-type");
  }
  const text = typeof candidate === "string" ? candidate.trim() : String(candidate);
  const separator = field.validation.inputFormat === "it-decimal" ? "," : ".";
  const escaped = separator === "." ? "\\." : separator;
  const match = new RegExp(`^-?(?:0|[1-9]\\d*)(?:${escaped}(\\d+))?$`).exec(text);
  if (!match) return failure(field.id, "invalid-format");
  if ((match[1]?.length ?? 0) > (field.validation.decimalPlaces ?? 0)) {
    return failure(field.id, "too-many-decimals");
  }
  const scaledDigits = text.replace(/^-/, "").replace(separator, "").replace(/^0+/, "") || "0";
  if (scaledDigits.length > 16 || BigInt(scaledDigits) > BigInt(Number.MAX_SAFE_INTEGER)) {
    return failure(field.id, "out-of-range");
  }
  const value = Number(separator === "," ? text.replace(",", ".") : text);
  if (!Number.isFinite(value)) return failure(field.id, "out-of-range");
  return withinBounds(field, value);
}

function withinBounds(field: TemplateFieldModel, value: number): Normalized {
  if (value < (field.validation.minimum ?? -Infinity) || value > (field.validation.maximum ?? Infinity)) {
    return failure(field.id, "out-of-range");
  }
  return success(value);
}

function isIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return year > 0 && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

function addCivilDay(value: string): string {
  let [year, month, day] = value.split("-").map(Number);
  day += 1;
  if (day > daysInMonth(year, month)) {
    day = 1;
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function daysInMonth(year: number, month: number): number {
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

function fold(value: string): string {
  return value.normalize("NFKC").trim().toLocaleLowerCase("it-IT");
}

function success(value: RuntimeValue): Normalized {
  return Object.freeze({ ok: true, value });
}

function failure(field: string, code: FieldRuntimeIssueCode): SetFieldResult & Normalized {
  return Object.freeze({ ok: false, issues: Object.freeze([Object.freeze({ field, code })]) });
}

function freezeState(
  values: Readonly<Record<string, RuntimeValue>>,
  skippedFieldIds: readonly string[],
): RuntimeState {
  const frozenValues = Object.fromEntries(Object.entries(values).map(([key, value]) => [
    key,
    Array.isArray(value) ? Object.freeze([...value]) : value,
  ]));
  return Object.freeze({
    values: Object.freeze(frozenValues),
    skippedFieldIds: Object.freeze([...skippedFieldIds]),
  });
}
