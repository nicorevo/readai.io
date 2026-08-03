// ai-generated: Codex | human-reviewed: yes | date: 2026-08-03
import type { ValidatedTemplateStructure } from "./template-runtime/templateSchemaBoundary";
import { createTemplateDefinitionRegistry } from "./templateRegistry";
import { eventRecordDeclarativeTemplate } from "./templates/eventRecordDeclarative";
import { eventRecordDeclarativeAdapter } from "./templates/eventRecordDeclarativeAdapter";
import {
  productionTemplateDefinitions,
  requireProductionReadyTemplateDefinitions,
} from "./templates/productionTemplateDefinitions";

export type TemplateField = Readonly<{
  id: string;
  kind: "string" | "date" | "string-list";
  required: boolean;
}>;

export type ValidationIssue = Readonly<{
  field: string;
  code: "required" | "invalid-type" | "invalid-date" | "unknown-field";
}>;

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; issues: readonly ValidationIssue[] };

export type FieldValidationMode = "set" | "item";
export type NormalizedFieldValue = string | readonly string[];

export type DocumentTemplate<TState = unknown, TValidatedState = unknown> = Readonly<{
  id: string;
  version: number;
  language: "it";
  title: string;
  description: string;
  fields: readonly TemplateField[];
  createInitialState(): TState;
  normalizeFieldValue(
    fieldId: string,
    value: unknown,
    mode: FieldValidationMode,
  ): ValidationResult<NormalizedFieldValue>;
  validate(input: unknown): ValidationResult<TValidatedState>;
  compile(state: TValidatedState): string;
}>;

type RegisteredTemplate = Readonly<{
  legacy: typeof eventRecordDeclarativeAdapter;
}>;

const templateRegistry = new Map<string, RegisteredTemplate>([
  [
    eventRecordDeclarativeAdapter.id,
    Object.freeze({
      legacy: eventRecordDeclarativeAdapter,
    }),
  ],
]);
const templateDefinitionRegistry = createTemplateDefinitionRegistry(
  requireProductionReadyTemplateDefinitions([
    eventRecordDeclarativeTemplate,
    ...productionTemplateDefinitions,
  ]),
);

export function getTemplate(id: string): typeof eventRecordDeclarativeAdapter | undefined {
  return templateRegistry.get(id)?.legacy;
}

export function listTemplates(): readonly typeof eventRecordDeclarativeAdapter[] {
  return Object.freeze([...templateRegistry.values()].map(({ legacy }) => legacy));
}

export function getTemplateDefinition(id: string): ValidatedTemplateStructure | undefined {
  return templateDefinitionRegistry.get(id);
}

export function listTemplateDefinitions(): readonly ValidatedTemplateStructure[] {
  return templateDefinitionRegistry.list();
}
