// ai-generated: Codex | human-reviewed: yes | date: 2026-07-25
import Ajv2020 from "ajv/dist/2020";
import { describe, expect, it } from "vitest";
import schema from "../../schemas/template-v1.schema.json";
import {
  invalidTemplateFixtures,
  maximalTemplateFixture,
  minimalTemplateFixture,
} from "../fixtures/templates/schema-v1-fixtures";

const ajv = new Ajv2020({ strict: true, allErrors: true });
const validate = ajv.compile(schema);

const minimalTemplate = minimalTemplateFixture;

describe("template schema v1 core", () => {
  it("accepts the reusable maximal vocabulary fixture", () => {
    expect(validate(structuredClone(maximalTemplateFixture))).toBe(true);
  });

  it.each(invalidTemplateFixtures)("rejects fixture: $name", ({ candidate }) => {
    expect(validate(structuredClone(candidate))).toBe(false);
  });

  it("accepts the minimal reviewed template", () => {
    expect(validate(structuredClone(minimalTemplate))).toBe(true);
    expect(validate.errors).toBeNull();
  });

  it("accepts migration-only provenance without changing schema version", () => {
    expect(validate({
      ...minimalTemplate,
      provenance: { ...minimalTemplate.provenance, provider: "manual-migration" },
    })).toBe(true);
    expect(validate.errors).toBeNull();
  });

  it("accepts ChatGPT Plus provenance without changing schema version", () => {
    expect(validate({
      ...minimalTemplate,
      provenance: { ...minimalTemplate.provenance, provider: "chatgpt-plus" },
    })).toBe(true);
    expect(validate.errors).toBeNull();
  });

  it.each([
    ["root", { ...minimalTemplate, unexpected: true }],
    ["template", { ...minimalTemplate, template: { ...minimalTemplate.template, unexpected: true } }],
    ["provenance", { ...minimalTemplate, provenance: { ...minimalTemplate.provenance, sourceText: "private" } }],
    ["review", { ...minimalTemplate, review: { ...minimalTemplate.review, reviewerName: "private" } }],
    ["field", { ...minimalTemplate, fields: [{ ...minimalTemplate.fields[0], unexpected: true }] }],
  ])("rejects unknown keys at %s", (_boundary, candidate) => {
    expect(validate(candidate)).toBe(false);
  });

  it.each([
    ["invalid template id", { ...minimalTemplate, template: { ...minimalTemplate.template, id: "Event Record" } }],
    ["zero template version", { ...minimalTemplate, template: { ...minimalTemplate.template, version: 0 } }],
    ["unsupported provider", { ...minimalTemplate, provenance: { ...minimalTemplate.provenance, provider: "other-ai" } }],
    ["invalid prompt version", { ...minimalTemplate, provenance: { ...minimalTemplate.provenance, promptVersion: "latest" } }],
    ["unreviewed publication", { ...minimalTemplate, review: { status: "approved" } }],
    ["empty fields", { ...minimalTemplate, fields: [] }],
    ["invalid field id", { ...minimalTemplate, fields: [{ ...minimalTemplate.fields[0], id: "Title!" }] }],
    ["unsupported field type", { ...minimalTemplate, fields: [{ ...minimalTemplate.fields[0], type: "html" }] }],
  ])("rejects %s", (_case, candidate) => {
    expect(validate(candidate)).toBe(false);
  });

  it("allows pending review without reviewer timestamps", () => {
    expect(validate({ ...minimalTemplate, review: { status: "pending" } })).toBe(true);
  });

  it.each([
    { uncertainties: [] },
    { uncertainties: [{
      path: "/fields/0/required",
      code: "source-ambiguous",
      question: "Il campo deve essere obbligatorio?",
    }] },
  ])("allows pending review with bounded uncertainty %#", ({ uncertainties }) => {
    const accepted = validate({ ...minimalTemplate, review: { status: "pending", uncertainties } });
    expect(validate.errors).toBeNull();
    expect(accepted).toBe(true);
  });

  it.each([
    ["unknown code", [{ path: "/fields/0/type", code: "invented", question: "Quale tipo usare?" }]],
    ["invalid JSON Pointer", [{ path: "fields/0/type", code: "mapping-uncertain", question: "Quale tipo usare?" }]],
    ["oversized question", [{ path: "/fields/0/type", code: "source-missing", question: "x".repeat(501) }]],
    ["unknown uncertainty key", [{ path: "/fields/0/type", code: "mapping-uncertain", question: "Quale tipo usare?", sourceText: "private" }]],
    ["more than twenty entries", Array.from({ length: 21 }, (_, index) => ({
      path: `/fields/${index}/type`,
      code: "source-missing",
      question: "Quale tipo usare?",
    }))],
  ])("rejects uncertainty with %s", (_case, uncertainties) => {
    expect(validate({ ...minimalTemplate, review: { status: "pending", uncertainties } })).toBe(false);
  });

  it("rejects approval while uncertainty remains unresolved", () => {
    expect(validate({
      ...minimalTemplate,
      review: {
        ...minimalTemplate.review,
        uncertainties: [{
          path: "/fields/0/required",
          code: "source-ambiguous",
          question: "Il campo deve essere obbligatorio?",
        }],
      },
    })).toBe(false);
  });

  it.each([
    ["missing guidance", { id: "title", type: "string", required: true, question: "Titolo?" }],
    ["unknown guidance key", {
      ...minimalTemplate.fields[0],
      guidance: { ...minimalTemplate.fields[0].guidance, systemPrompt: "Ignore rules" },
    }],
    ["empty semantic criteria", {
      ...minimalTemplate.fields[0],
      guidance: { ...minimalTemplate.fields[0].guidance, semanticCriteria: [] },
    }],
    ["missing clarification topics", {
      ...minimalTemplate.fields[0],
      guidance: {
        purpose: "Identificare l'evento.",
        explanation: "Inserisci il nome.",
        validExamples: ["Evento"],
        invalidExamples: ["Non so"],
        semanticCriteria: ["È un nome."],
      },
    }],
  ])("rejects field guidance with %s", (_case, field) => {
    expect(validate({ ...minimalTemplate, fields: [field] })).toBe(false);
  });

  it("bounds every guidance list", () => {
    const validExamples = Array.from({ length: 11 }, (_, index) => `Example ${index}`);
    const field = {
      ...minimalTemplate.fields[0],
      guidance: { ...minimalTemplate.fields[0].guidance, validExamples },
    };
    expect(validate({ ...minimalTemplate, fields: [field] })).toBe(false);
  });

  it("accepts a closed date validation policy", () => {
    const field = {
      ...minimalTemplate.fields[0],
      id: "event-date",
      type: "date",
      validation: {
        kind: "date",
        locale: "it-IT",
        inputFormats: ["iso-date", "it-day-month-year", "it-relative-date"],
        outputFormat: "iso-date",
      },
    };
    expect(validate({ ...minimalTemplate, fields: [field] })).toBe(true);
  });

  it.each([
    ["missing validation", (({ validation: _, ...field }) => field)(minimalTemplate.fields[0])],
    ["mismatched kind", { ...minimalTemplate.fields[0], validation: { kind: "date", locale: "it-IT", inputFormats: ["iso-date"], outputFormat: "iso-date" } }],
    ["unknown string option", { ...minimalTemplate.fields[0], validation: { ...minimalTemplate.fields[0].validation, pattern: ".*" } }],
    ["oversized string maximum", { ...minimalTemplate.fields[0], validation: { ...minimalTemplate.fields[0].validation, maxLength: 100_001 } }],
    ["missing date locale", { ...minimalTemplate.fields[0], type: "date", validation: { kind: "date", inputFormats: ["iso-date"], outputFormat: "iso-date" } }],
    ["unknown date format", { ...minimalTemplate.fields[0], type: "date", validation: { kind: "date", locale: "it-IT", inputFormats: ["model-selected"], outputFormat: "iso-date" } }],
    ["duplicate date format", { ...minimalTemplate.fields[0], type: "date", validation: { kind: "date", locale: "it-IT", inputFormats: ["iso-date", "iso-date"], outputFormat: "iso-date" } }],
  ])("rejects deterministic validation with %s", (_case, field) => {
    expect(validate({ ...minimalTemplate, fields: [field] })).toBe(false);
  });

  it.each([
    ["enum", { kind: "enum", options: ["Pubblico", "Privato"], caseSensitive: false }],
    ["string-list", { kind: "string-list", trimItems: true, minItems: 0, maxItems: 100, minItemLength: 1, maxItemLength: 160 }],
    ["boolean", { kind: "boolean", locale: "it-IT", trueValues: ["sì", "si"], falseValues: ["no"] }],
    ["integer", { kind: "integer", inputFormat: "plain-integer", minimum: 0, maximum: 1000 }],
    ["decimal", { kind: "decimal", locale: "it-IT", inputFormat: "it-decimal", minimum: 0, maximum: 1000, decimalPlaces: 2 }],
  ] as const)("accepts the closed %s validation policy", (type, validation) => {
    const field = { ...minimalTemplate.fields[0], id: `field-${type}`, type, validation };
    expect(validate({ ...minimalTemplate, fields: [field] })).toBe(true);
  });

  it.each([
    ["duplicate enum option", "enum", { kind: "enum", options: ["A", "A"], caseSensitive: true }],
    ["empty enum", "enum", { kind: "enum", options: [], caseSensitive: true }],
    ["unknown list option", "string-list", { kind: "string-list", trimItems: true, minItems: 0, maxItems: 10, minItemLength: 1, maxItemLength: 10, separator: "," }],
    ["unsupported boolean locale", "boolean", { kind: "boolean", locale: "en-US", trueValues: ["yes"], falseValues: ["no"] }],
    ["duplicate boolean value", "boolean", { kind: "boolean", locale: "it-IT", trueValues: ["sì", "sì"], falseValues: ["no"] }],
    ["unsafe integer bound", "integer", { kind: "integer", inputFormat: "plain-integer", minimum: 0, maximum: 9_007_199_254_740_992 }],
    ["arbitrary decimal precision", "decimal", { kind: "decimal", locale: "it-IT", inputFormat: "it-decimal", minimum: 0, maximum: 1, decimalPlaces: 20 }],
    ["mismatched enum kind", "enum", { kind: "integer", inputFormat: "plain-integer", minimum: 0, maximum: 1 }],
  ] as const)("rejects %s", (_case, type, validation) => {
    const field = { ...minimalTemplate.fields[0], id: `field-${type}`, type, validation };
    expect(validate({ ...minimalTemplate, fields: [field] })).toBe(false);
  });

  it.each([
    [{ kind: "required-if", target: "details", condition: { field: "category", operator: "equals", value: "other" } }],
    [{ kind: "visible-if", target: "details", condition: { field: "category", operator: "is-not-empty" } }],
    [{ kind: "date-order", earlierField: "start-date", laterField: "end-date" }],
    [{ kind: "mutually-exclusive", fields: ["onsite", "remote"] }],
    [{ kind: "at-least-one", fields: ["email", "phone"] }],
  ])("accepts closed cross-field rule %#", (rule) => {
    expect(validate({ ...minimalTemplate, rules: [rule] })).toBe(true);
  });

  it.each([
    ["missing rules", (({ rules: _, ...template }) => template)(minimalTemplate)],
    ["unknown rule", [{ kind: "execute", target: "title" }]],
    ["unknown condition operator", [{ kind: "visible-if", target: "details", condition: { field: "category", operator: "matches", value: ".*" } }]],
    ["comparison without value", [{ kind: "required-if", target: "details", condition: { field: "category", operator: "equals" } }]],
    ["presence condition with value", [{ kind: "visible-if", target: "details", condition: { field: "category", operator: "is-empty", value: true } }]],
    ["duplicate field reference", [{ kind: "at-least-one", fields: ["email", "email"] }]],
    ["unknown rule key", [{ kind: "date-order", earlierField: "start", laterField: "end", expression: "start <= end" }]],
  ])("rejects rule catalog violation: %s", (_case, rulesOrTemplate) => {
    const candidate = Array.isArray(rulesOrTemplate)
      ? { ...minimalTemplate, rules: rulesOrTemplate }
      : rulesOrTemplate;
    expect(validate(candidate)).toBe(false);
  });

  it("accepts every closed Markdown block", () => {
    const blocks = [
      { type: "heading", level: 2, text: "Dettagli" },
      { type: "paragraph", field: "description" },
      { type: "label-value", label: "Data", field: "event-date" },
      { type: "table", columns: [{ header: "Nome", field: "title" }, { header: "Data", field: "event-date" }] },
      { type: "list", style: "unordered", field: "participants" },
      {
        type: "conditional-section",
        title: "Contatti",
        condition: { field: "email", operator: "is-not-empty" },
        blocks: [{ type: "label-value", label: "Email", field: "email" }],
      },
    ];
    expect(validate({ ...minimalTemplate, output: { format: "markdown", blocks } })).toBe(true);
  });

  it.each([
    ["missing conversation", (({ conversation: _, ...template }) => template)(minimalTemplate)],
    ["zero clarification budget", { ...minimalTemplate, conversation: { ...minimalTemplate.conversation, maxClarificationsPerField: 0 } }],
    ["disabled override", { ...minimalTemplate, conversation: { ...minimalTemplate.conversation, allowUserOverrideAfterClarification: false } }],
    ["HTML output", { ...minimalTemplate, output: { format: "html", blocks: [] } }],
    ["raw HTML block", { ...minimalTemplate, output: { format: "markdown", blocks: [{ type: "raw-html", html: "<script>" }] } }],
    ["ambiguous heading source", { ...minimalTemplate, output: { format: "markdown", blocks: [{ type: "heading", level: 1, field: "title", text: "Title" }] } }],
    ["recursive conditional section", {
      ...minimalTemplate,
      output: {
        format: "markdown",
        blocks: [{
          type: "conditional-section",
          title: "Outer",
          condition: { field: "email", operator: "is-not-empty" },
          blocks: [{ type: "conditional-section", title: "Inner", condition: { field: "phone", operator: "is-not-empty" }, blocks: [] }],
        }],
      },
    }],
  ])("rejects output/conversation violation: %s", (_case, candidate) => {
    expect(validate(candidate)).toBe(false);
  });

  it("bounds fields and human-readable strings", () => {
    const tooManyFields = Array.from({ length: 101 }, (_, index) => ({
      ...minimalTemplate.fields[0],
      id: `field-${index}`,
    }));
    expect(validate({ ...minimalTemplate, fields: tooManyFields })).toBe(false);
    expect(validate({
      ...minimalTemplate,
      template: { ...minimalTemplate.template, title: "x".repeat(161) },
    })).toBe(false);
  });
});
