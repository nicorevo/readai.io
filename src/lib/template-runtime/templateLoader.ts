// ai-generated: Codex | human-reviewed: yes | date: 2026-07-27
import {
  validateTemplateReferences,
  type TemplateReferentialIssue,
} from "./templateReferentialValidator";
import {
  validateTemplateStructure,
  type TemplateSchemaIssue,
  type ValidatedTemplateStructure,
} from "./templateSchemaBoundary";
import { parseTemplateYaml } from "./templateYamlParser";

export type TemplateLoadStage = "syntax" | "structure" | "references";
export type TemplateLoadIssue = TemplateSchemaIssue | TemplateReferentialIssue;
export type TemplateLoadResult =
  | { readonly ok: true; readonly value: ValidatedTemplateStructure }
  | {
      readonly ok: false;
      readonly stage: TemplateLoadStage;
      readonly issues: readonly TemplateLoadIssue[];
    };

export function loadTemplateYaml(source: string): TemplateLoadResult {
  const parsed = parseTemplateYaml(source);
  if (!parsed.ok) {
    return failure("syntax", [{ code: parsed.code, path: "/" }]);
  }

  const structured = validateTemplateStructure(parsed.value);
  if (!structured.ok) return failure("structure", structured.issues);

  const referenceIssues = validateTemplateReferences(structured.value);
  if (referenceIssues.length > 0) return failure("references", referenceIssues);

  return Object.freeze({ ok: true, value: structured.value });
}

function failure(
  stage: TemplateLoadStage,
  issues: readonly TemplateLoadIssue[],
): TemplateLoadResult {
  const frozenIssues = Object.freeze(issues.map((issue) => Object.freeze(issue)));
  return Object.freeze({ ok: false, stage, issues: frozenIssues });
}
