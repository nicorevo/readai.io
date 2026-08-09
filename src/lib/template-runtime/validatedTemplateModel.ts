// ai-generated: Codex | human-reviewed: yes | date: 2026-07-30
import type { ValidatedTemplateStructure } from "./templateSchemaBoundary";

export type FieldType =
  | "string"
  | "date"
  | "enum"
  | "string-list"
  | "boolean"
  | "integer"
  | "decimal";

export type Condition = Readonly<{
  field: string;
  operator: "equals" | "not-equals" | "includes" | "is-empty" | "is-not-empty";
  value?: string | number | boolean | null;
}>;

export type FieldValidation = Readonly<{
  kind: FieldType;
  trim?: boolean;
  locale?: "it-IT";
  inputFormats?: readonly ("iso-date" | "it-day-month-year" | "it-relative-date")[];
  inputFormat?: "plain-integer" | "plain-decimal" | "it-decimal";
  outputFormat?: "iso-date";
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  maxItems?: number;
  minItemLength?: number;
  maxItemLength?: number;
  minimum?: number;
  maximum?: number;
  decimalPlaces?: number;
  options?: readonly string[];
  caseSensitive?: boolean;
  trimItems?: boolean;
  trueValues?: readonly string[];
  falseValues?: readonly string[];
}>;

export type FieldGuidance = Readonly<{
  purpose: string;
  explanation: string;
  validExamples: readonly string[];
  invalidExamples: readonly string[];
  semanticCriteria: readonly string[];
  clarificationTopics: readonly string[];
}>;

export type TemplateFieldModel = Readonly<{
  id: string;
  type: FieldType;
  required: boolean;
  question: string;
  help?: string;
  guidance: FieldGuidance;
  validation: FieldValidation;
}>;

export type SemanticFieldProjection = Readonly<{
  template: Readonly<{ id: string; version: number }>;
  field: Readonly<{
    id: string;
    type: FieldType;
    question: string;
    guidance: FieldGuidance;
  }>;
  maxClarificationsPerField: number;
}>;

export type TemplateRuleModel =
  | Readonly<{ kind: "required-if"; target: string; condition: Condition }>
  | Readonly<{ kind: "visible-if"; target: string; condition: Condition }>
  | Readonly<{ kind: "date-order"; earlierField: string; laterField: string }>
  | Readonly<{ kind: "mutually-exclusive"; fields: readonly string[] }>
  | Readonly<{ kind: "at-least-one"; fields: readonly string[] }>;

export type OutputBlockModel = Readonly<{
  type: "heading" | "paragraph" | "label-value" | "table" | "list" | "conditional-section";
  level?: number;
  text?: string;
  label?: string;
  title?: string;
  style?: "ordered" | "unordered";
  field?: string;
  columns?: readonly Readonly<{ header: string; field: string }>[];
  condition?: Condition;
  blocks?: readonly OutputBlockModel[];
}>;

export type ValidatedTemplateModel = Readonly<{
  schemaVersion: 1;
  template: Readonly<{
    id: string;
    version: number;
    language: string;
    title: string;
    purpose: string;
  }>;
  provenance: Readonly<{
    sourceKind: "pdf" | "docx" | "odt" | "markdown" | "text" | "other";
    promptVersion: string;
    provider: "gemini-pro" | "chatgpt-pro" | "chatgpt-plus" | "manual-migration";
    generatedAt: string;
  }>;
  review: Readonly<{
    status: "pending" | "approved" | "rejected";
    functionalReviewedAt?: string;
    developerReviewedAt?: string;
    uncertainties?: readonly Readonly<{ path: string; code: string; question: string }>[];
  }>;
  fields: readonly TemplateFieldModel[];
  rules: readonly TemplateRuleModel[];
  conversation: Readonly<{
    maxClarificationsPerField: number;
    allowUserOverrideAfterClarification: true;
  }>;
  output: Readonly<{ format: "markdown"; blocks: readonly OutputBlockModel[] }>;
}>;

export function viewValidatedTemplate(
  validated: ValidatedTemplateStructure,
): ValidatedTemplateModel {
  return validated as unknown as ValidatedTemplateModel;
}

export function projectSemanticField(
  validated: ValidatedTemplateStructure,
  fieldId: string,
): SemanticFieldProjection | undefined {
  const model = viewValidatedTemplate(validated);
  const field = model.fields.find((candidate) => candidate.id === fieldId);
  if (!field) return undefined;

  return Object.freeze({
    template: Object.freeze({
      id: model.template.id,
      version: model.template.version,
    }),
    field: Object.freeze({
      id: field.id,
      type: field.type,
      question: field.question,
      guidance: field.guidance,
    }),
    maxClarificationsPerField: model.conversation.maxClarificationsPerField,
  });
}
