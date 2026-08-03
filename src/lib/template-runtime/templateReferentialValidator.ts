// ai-generated: Codex | human-reviewed: yes | date: 2026-07-27
import type { ValidatedTemplateStructure } from "./templateSchemaBoundary";
import {
  viewValidatedTemplate,
  type Condition,
  type FieldValidation as Validation,
  type OutputBlockModel as OutputBlock,
  type TemplateFieldModel as Field,
} from "./validatedTemplateModel";

export type TemplateReferentialIssue = {
  readonly code: string;
  readonly path: string;
  readonly relatedPaths?: readonly string[];
};

export function validateTemplateReferences(
  validated: ValidatedTemplateStructure,
): readonly TemplateReferentialIssue[] {
  const template = viewValidatedTemplate(validated);
  const issues: TemplateReferentialIssue[] = [];
  const fields = new Map<string, { field: Field; index: number }>();

  template.fields.forEach((field, index) => {
    const existing = fields.get(field.id);
    if (existing) {
      add(issues, "duplicate-field-id", `/fields/${index}/id`, [`/fields/${existing.index}/id`]);
    } else {
      fields.set(field.id, { field, index });
    }
    validateBounds(field, index, issues);
    validateLabels(field, index, issues);
  });

  const visibleEdges = new Map<string, { target: string; ruleIndex: number }[]>();
  const requiredTargets = new Set(template.fields.filter(({ required }) => required).map(({ id }) => id));
  template.rules.forEach((rule, index) => {
    const path = `/rules/${index}`;
    if (rule.kind === "required-if" || rule.kind === "visible-if") {
      reference(fields, rule.target, `${path}/target`, issues);
      validateCondition(rule.condition, `${path}/condition`, fields, issues);
      if (rule.kind === "required-if") requiredTargets.add(rule.target);
      if (rule.kind === "visible-if" && fields.has(rule.target) && fields.has(rule.condition.field)) {
        const edges = visibleEdges.get(rule.condition.field) ?? [];
        edges.push({ target: rule.target, ruleIndex: index });
        visibleEdges.set(rule.condition.field, edges);
      }
      return;
    }
    if (rule.kind === "date-order") {
      validateDateReference(rule.earlierField, `${path}/earlierField`, fields, issues);
      validateDateReference(rule.laterField, `${path}/laterField`, fields, issues);
      if (rule.earlierField === rule.laterField) {
        add(issues, "duplicate-date-reference", `${path}/laterField`, [`${path}/earlierField`]);
      }
      return;
    }
    rule.fields.forEach((fieldId, fieldIndex) => reference(fields, fieldId, `${path}/fields/${fieldIndex}`, issues));
    if (rule.kind === "mutually-exclusive") {
      const required = rule.fields
        .map((id) => fields.get(id))
        .filter((entry): entry is { field: Field; index: number } => entry?.field.required === true);
      if (required.length > 1) {
        add(issues, "impossible-required-combination", `${path}/fields`, required.map(({ index: fieldIndex }) => `/fields/${fieldIndex}/required`));
      }
    }
  });

  validateVisibilityCycles(visibleEdges, issues);
  const outputFields = new Set<string>();
  validateOutput(template.output.blocks, "/output/blocks", fields, outputFields, issues);
  requiredTargets.forEach((id) => {
    const entry = fields.get(id);
    if (entry && !outputFields.has(id)) add(issues, "required-field-not-output", `/fields/${entry.index}/id`);
  });

  return Object.freeze(issues);
}

function validateBounds(field: Field, index: number, issues: TemplateReferentialIssue[]): void {
  const pairs: [keyof Validation, keyof Validation][] = field.type === "string"
    ? [["minLength", "maxLength"]]
    : field.type === "string-list"
      ? [["minItems", "maxItems"], ["minItemLength", "maxItemLength"]]
      : field.type === "integer" || field.type === "decimal"
        ? [["minimum", "maximum"]]
        : [];
  pairs.forEach(([minimum, maximum]) => {
    const left = field.validation[minimum];
    const right = field.validation[maximum];
    if (typeof left === "number" && typeof right === "number" && left > right) {
      add(issues, "invalid-bound-order", `/fields/${index}/validation/${minimum}`, [`/fields/${index}/validation/${maximum}`]);
    }
  });
}

function validateLabels(field: Field, index: number, issues: TemplateReferentialIssue[]): void {
  if (field.type === "enum" && field.validation.caseSensitive === false) {
    findNormalizedDuplicates(field.validation.options ?? [], (duplicate, original) =>
      add(issues, "duplicate-normalized-enum-option", `/fields/${index}/validation/options/${duplicate}`, [`/fields/${index}/validation/options/${original}`]));
  }
  if (field.type === "boolean") {
    const trueLabels = new Map((field.validation.trueValues ?? []).map((value, labelIndex) => [normalize(value), labelIndex]));
    (field.validation.falseValues ?? []).forEach((value, labelIndex) => {
      const original = trueLabels.get(normalize(value));
      if (original !== undefined) {
        add(issues, "overlapping-boolean-label", `/fields/${index}/validation/falseValues/${labelIndex}`, [`/fields/${index}/validation/trueValues/${original}`]);
      }
    });
  }
}

function findNormalizedDuplicates(values: readonly string[], report: (duplicate: number, original: number) => void): void {
  const seen = new Map<string, number>();
  values.forEach((value, index) => {
    const key = normalize(value);
    const original = seen.get(key);
    if (original === undefined) seen.set(key, index);
    else report(index, original);
  });
}

function normalize(value: string): string {
  return value.normalize("NFKC").trim().toLocaleLowerCase("it-IT");
}

function validateCondition(
  condition: Condition,
  path: string,
  fields: Map<string, { field: Field; index: number }>,
  issues: TemplateReferentialIssue[],
): void {
  const entry = reference(fields, condition.field, `${path}/field`, issues);
  if (!entry || condition.operator === "is-empty" || condition.operator === "is-not-empty") return;
  const compatible = condition.operator === "includes"
    ? entry.field.type === "string-list" && typeof condition.value === "string"
    : valueMatchesField(condition.value, entry.field);
  if (!compatible) add(issues, "incompatible-condition", `${path}/operator`, [`/fields/${entry.index}/type`]);
}

function valueMatchesField(value: Condition["value"], field: Field): boolean {
  if (field.type === "boolean") return typeof value === "boolean";
  if (field.type === "integer" || field.type === "decimal") return typeof value === "number";
  if (field.type === "string" || field.type === "date") return typeof value === "string";
  if (field.type === "enum") {
    if (typeof value !== "string") return false;
    const options = field.validation.options ?? [];
    return field.validation.caseSensitive ? options.includes(value) : options.some((option) => normalize(option) === normalize(value));
  }
  return false;
}

function reference(
  fields: Map<string, { field: Field; index: number }>,
  id: string,
  path: string,
  issues: TemplateReferentialIssue[],
): { field: Field; index: number } | undefined {
  const entry = fields.get(id);
  if (!entry) add(issues, "unknown-field-reference", path);
  return entry;
}

function validateDateReference(
  id: string,
  path: string,
  fields: Map<string, { field: Field; index: number }>,
  issues: TemplateReferentialIssue[],
): void {
  const entry = reference(fields, id, path, issues);
  if (entry && entry.field.type !== "date") add(issues, "incompatible-date-reference", path, [`/fields/${entry.index}/type`]);
}

function validateVisibilityCycles(
  edges: Map<string, { target: string; ruleIndex: number }[]>,
  issues: TemplateReferentialIssue[],
): void {
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const pathRules: number[] = [];
  const visit = (id: string): void => {
    if (visited.has(id)) return;
    visiting.add(id);
    for (const edge of edges.get(id) ?? []) {
      if (visiting.has(edge.target)) {
        const relatedRule = pathRules[pathRules.length - 1];
        add(issues, "visibility-cycle", `/rules/${edge.ruleIndex}/target`, relatedRule === undefined ? undefined : [`/rules/${relatedRule}/target`]);
        continue;
      }
      pathRules.push(edge.ruleIndex);
      visit(edge.target);
      pathRules.pop();
    }
    visiting.delete(id);
    visited.add(id);
  };
  edges.forEach((_value, id) => visit(id));
}

function validateOutput(
  blocks: readonly OutputBlock[],
  path: string,
  fields: Map<string, { field: Field; index: number }>,
  outputFields: Set<string>,
  issues: TemplateReferentialIssue[],
): void {
  blocks.forEach((block, index) => {
    const blockPath = `${path}/${index}`;
    if (block.field) {
      const entry = reference(fields, block.field, `${blockPath}/field`, issues);
      if (entry) {
        outputFields.add(block.field);
        if (block.type === "list" && entry.field.type !== "string-list") {
          add(issues, "incompatible-output-reference", `${blockPath}/field`, [`/fields/${entry.index}/type`]);
        }
      }
    }
    block.columns?.forEach((column, columnIndex) => {
      if (reference(fields, column.field, `${blockPath}/columns/${columnIndex}/field`, issues)) outputFields.add(column.field);
    });
    if (block.condition) validateCondition(block.condition, `${blockPath}/condition`, fields, issues);
    if (block.blocks) validateOutput(block.blocks, `${blockPath}/blocks`, fields, outputFields, issues);
  });
}

function add(
  issues: TemplateReferentialIssue[],
  code: string,
  path: string,
  relatedPaths?: string[],
): void {
  issues.push(Object.freeze(relatedPaths ? { code, path, relatedPaths: Object.freeze(relatedPaths) } : { code, path }));
}
