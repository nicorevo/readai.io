// ai-generated: Codex | human-reviewed: yes | date: 2026-07-25
import validateSchemaV1 from "./generated/templateSchemaV1.js";
import type { DecodedYamlRecord } from "./yamlAstDecoder";

declare const validatedTemplateV1: unique symbol;
export type ValidatedTemplateStructure = Readonly<Record<string, unknown>> & {
  readonly [validatedTemplateV1]: true;
};

export type TemplateSchemaIssue = {
  readonly code: string;
  readonly path: string;
};

export type TemplateSchemaResult =
  | { readonly ok: true; readonly value: ValidatedTemplateStructure }
  | { readonly ok: false; readonly issues: readonly TemplateSchemaIssue[] };

export function validateTemplateStructure(candidate: DecodedYamlRecord): TemplateSchemaResult {
  if (validateSchemaV1(candidate)) {
    return { ok: true, value: candidate as unknown as ValidatedTemplateStructure };
  }

  const issues = (validateSchemaV1.errors ?? [])
    .map((error) => ({
      code: schemaCode(error.keyword),
      path: schemaPath(error.instancePath, error.keyword, error.params),
    }))
    .sort((left, right) => left.path.localeCompare(right.path) || left.code.localeCompare(right.code));
  return { ok: false, issues: Object.freeze(issues) };
}

function schemaCode(keyword: string): string {
  if (keyword === "additionalProperties") return "schema-unknown-key";
  return `schema-${keyword.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
}

function schemaPath(instancePath: string, keyword: string, params: Record<string, unknown>): string {
  if (keyword === "required" && typeof params.missingProperty === "string") {
    return `${instancePath}/${escapePointer(params.missingProperty)}`;
  }
  if (keyword === "additionalProperties" && typeof params.additionalProperty === "string") {
    return `${instancePath}/${escapePointer(params.additionalProperty)}`;
  }
  return instancePath || "/";
}

function escapePointer(segment: string): string {
  return segment.replace(/~/g, "~0").replace(/\//g, "~1");
}
