// ai-generated: Codex | human-reviewed: yes | date: 2026-07-25
import { describe, expect, it } from "vitest";
import { stringify } from "yaml";
import { validateTemplateReferences } from "../../src/lib/template-runtime/templateReferentialValidator";
import { validateTemplateStructure, type ValidatedTemplateStructure } from "../../src/lib/template-runtime/templateSchemaBoundary";
import { parseTemplateYaml } from "../../src/lib/template-runtime/templateYamlParser";
import { maximalTemplateFixture } from "../fixtures/templates/schema-v1-fixtures";

type ReferentialIssue = {
  readonly code: string;
  readonly path: string;
  readonly relatedPaths?: readonly string[];
};

type ValidateReferences = (template: ValidatedTemplateStructure) => readonly ReferentialIssue[];

const validateReferences: ValidateReferences = validateTemplateReferences;

function cloneFixture(): any {
  return structuredClone(maximalTemplateFixture);
}

function structurallyValidate(template: unknown): ValidatedTemplateStructure {
  const parsed = parseTemplateYaml(stringify(template, { aliasDuplicateObjects: false }));
  if (!parsed.ok) throw new Error(`fixture YAML failed: ${parsed.code}`);
  const validated = validateTemplateStructure(parsed.value);
  if (!validated.ok) throw new Error(`fixture schema failed: ${JSON.stringify(validated.issues)}`);
  return validated.value;
}

describe("template v1 referential validation", () => {
  it("accepts the full-vocabulary fixture", () => {
    expect(validateReferences(structurallyValidate(cloneFixture()))).toEqual([]);
  });

  it("rejects duplicate field IDs", () => {
    const template = cloneFixture();
    template.fields[1].id = template.fields[0].id;
    expect(validateReferences(structurallyValidate(template))).toContainEqual({
      code: "duplicate-field-id",
      path: "/fields/1/id",
      relatedPaths: ["/fields/0/id"],
    });
  });

  it.each([
    ["string", "minLength", 20, "maxLength", 10],
    ["string-list", "minItems", 20, "maxItems", 10],
    ["string-list", "minItemLength", 20, "maxItemLength", 10],
    ["integer", "minimum", 20, "maximum", 10],
    ["decimal", "minimum", 20, "maximum", 10],
  ])("rejects inverted %s bounds", (type, minKey, min, maxKey, max) => {
    const template = cloneFixture();
    const index = template.fields.findIndex((field: any) => field.type === type);
    template.fields[index].validation[minKey] = min;
    template.fields[index].validation[maxKey] = max;
    expect(validateReferences(structurallyValidate(template))).toContainEqual({
      code: "invalid-bound-order",
      path: `/fields/${index}/validation/${minKey}`,
      relatedPaths: [`/fields/${index}/validation/${maxKey}`],
    });
  });

  it("rejects case-folded duplicate enum options", () => {
    const template = cloneFixture();
    const index = template.fields.findIndex((field: any) => field.type === "enum");
    template.fields[index].validation.options = ["Pubblico", "PUBBLICO"];
    expect(validateReferences(structurallyValidate(template))).toContainEqual({
      code: "duplicate-normalized-enum-option",
      path: `/fields/${index}/validation/options/1`,
      relatedPaths: [`/fields/${index}/validation/options/0`],
    });
  });

  it("rejects overlapping normalized boolean labels", () => {
    const template = cloneFixture();
    const index = template.fields.findIndex((field: any) => field.type === "boolean");
    template.fields[index].validation.falseValues = ["SÌ"];
    expect(validateReferences(structurallyValidate(template))).toContainEqual({
      code: "overlapping-boolean-label",
      path: `/fields/${index}/validation/falseValues/0`,
      relatedPaths: [`/fields/${index}/validation/trueValues/0`],
    });
  });

  it("rejects unknown and type-incompatible condition references", () => {
    const unknown = cloneFixture();
    unknown.rules[0].condition.field = "missing-field";
    expect(validateReferences(structurallyValidate(unknown))).toContainEqual({
      code: "unknown-field-reference",
      path: "/rules/0/condition/field",
    });

    const incompatible = cloneFixture();
    incompatible.rules[0].condition = { field: "capacity", operator: "includes", value: "x" };
    expect(validateReferences(structurallyValidate(incompatible))).toContainEqual({
      code: "incompatible-condition",
      path: "/rules/0/condition/operator",
      relatedPaths: ["/fields/6/type"],
    });

    const nonStringIncludes = cloneFixture();
    nonStringIncludes.rules[0].condition = {
      field: "participants",
      operator: "includes",
      value: 7,
    };
    expect(validateReferences(structurallyValidate(nonStringIncludes))).toContainEqual({
      code: "incompatible-condition",
      path: "/rules/0/condition/operator",
      relatedPaths: ["/fields/4/type"],
    });
  });

  it("rejects visibility cycles", () => {
    const template = cloneFixture();
    template.rules = [
      { kind: "visible-if", target: "cost", condition: { field: "capacity", operator: "is-not-empty" } },
      { kind: "visible-if", target: "capacity", condition: { field: "cost", operator: "is-not-empty" } },
    ];
    expect(validateReferences(structurallyValidate(template))).toContainEqual({
      code: "visibility-cycle",
      path: "/rules/1/target",
      relatedPaths: ["/rules/0/target"],
    });
  });

  it("rejects incompatible date-order fields", () => {
    const template = cloneFixture();
    template.rules[2].laterField = "capacity";
    expect(validateReferences(structurallyValidate(template))).toContainEqual({
      code: "incompatible-date-reference",
      path: "/rules/2/laterField",
      relatedPaths: ["/fields/6/type"],
    });
  });

  it("rejects mechanically impossible required combinations", () => {
    const template = cloneFixture();
    template.rules.push({ kind: "mutually-exclusive", fields: ["title", "event-date"] });
    expect(validateReferences(structurallyValidate(template))).toContainEqual({
      code: "impossible-required-combination",
      path: "/rules/5/fields",
      relatedPaths: ["/fields/0/required", "/fields/1/required"],
    });
  });

  it("rejects incompatible and missing output references", () => {
    const incompatible = cloneFixture();
    incompatible.output.blocks[4].field = "title";
    expect(validateReferences(structurallyValidate(incompatible))).toContainEqual({
      code: "incompatible-output-reference",
      path: "/output/blocks/4/field",
      relatedPaths: ["/fields/0/type"],
    });

    const missing = cloneFixture();
    missing.output.blocks[0].field = "missing-field";
    expect(validateReferences(structurallyValidate(missing))).toContainEqual({
      code: "unknown-field-reference",
      path: "/output/blocks/0/field",
    });
  });

  it("rejects required fields absent from output", () => {
    const template = cloneFixture();
    template.output.blocks = template.output.blocks.filter(
      (block: any) => JSON.stringify(block).includes("category") === false,
    );
    expect(validateReferences(structurallyValidate(template))).toContainEqual({
      code: "required-field-not-output",
      path: "/fields/3/id",
    });
  });
});
