// ai-generated: Codex | human-reviewed: yes | date: 2026-08-02
import { describe, expect, it } from "vitest";
import source from "../../src/lib/templates/event-record.yaml?raw";
import { eventRecordDeclarativeTemplate } from "../../src/lib/templates/eventRecordDeclarative";
import { loadTemplateYaml } from "../../src/lib/template-runtime/templateLoader";
import { viewValidatedTemplate } from "../../src/lib/template-runtime/validatedTemplateModel";

describe("event-record declarative artifact", () => {
  it("loads one approved migration template through the composed boundary", () => {
    const model = viewValidatedTemplate(eventRecordDeclarativeTemplate);

    expect(model.schemaVersion).toBe(1);
    expect(model.template).toMatchObject({
      id: "event-record",
      version: 1,
      language: "it",
      title: "Scheda evento",
    });
    expect(model.provenance).toMatchObject({
      promptVersion: "1.0.2",
      provider: "manual-migration",
    });
    expect(model.review).toEqual({
      status: "approved",
      functionalReviewedAt: "2026-07-28T16:10:24Z",
      developerReviewedAt: "2026-07-28T16:10:24Z",
      uncertainties: [],
    });
    expect(model.fields.map(({ id }) => id)).toEqual([
      "title", "date", "location", "description", "participants",
    ]);
    expect(model.rules).toEqual([]);
    expect(model.output.blocks.map(({ type }) => type)).toEqual([
      "heading", "table", "conditional-section", "conditional-section",
    ]);
    expect(Object.isFrozen(eventRecordDeclarativeTemplate)).toBe(true);
    expect(Object.getPrototypeOf(eventRecordDeclarativeTemplate)).toBeNull();
    expect(Object.getPrototypeOf(model.template)).toBeNull();
    expect(Object.getPrototypeOf(model.fields[0])).toBeNull();
  });

  it("is deeply equal to the canonical YAML loader result", () => {
    const canonical = loadTemplateYaml(source);

    expect(canonical.ok).toBe(true);
    if (!canonical.ok) return;
    expect(eventRecordDeclarativeTemplate).toEqual(canonical.value);
  });
});
