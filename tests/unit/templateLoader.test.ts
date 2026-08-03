// ai-generated: Codex | human-reviewed: yes | date: 2026-07-27
import { describe, expect, it } from "vitest";
import { stringify } from "yaml";
import { loadTemplateYaml } from "../../src/lib/template-runtime/templateLoader";
import {
  maximalTemplateFixture,
  minimalTemplateFixture,
} from "../fixtures/templates/schema-v1-fixtures";

function yamlOf(template: unknown): string {
  return stringify(template, { aliasDuplicateObjects: false });
}

describe("loadTemplateYaml", () => {
  it("returns the opaque validated template after all three validation stages", () => {
    const result = loadTemplateYaml(yamlOf(structuredClone(maximalTemplateFixture)));

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toMatchObject({ schemaVersion: 1 });
  });

  it("categorizes syntax failures without exposing parser details or source values", () => {
    const result = loadTemplateYaml("secret-field: [");

    expect(result).toEqual({
      ok: false,
      stage: "syntax",
      issues: [{ code: "invalid-yaml", path: "/" }],
    });
    if (!result.ok) expect(Object.isFrozen(result.issues)).toBe(true);
  });

  it("categorizes structural failures with schema paths", () => {
    const template = structuredClone(maximalTemplateFixture) as any;
    delete template.template.title;

    expect(loadTemplateYaml(yamlOf(template))).toEqual({
      ok: false,
      stage: "structure",
      issues: [{ code: "schema-required", path: "/template/title" }],
    });
  });

  it("categorizes referential failures only after structural validation", () => {
    const template = structuredClone(maximalTemplateFixture) as any;
    template.fields.push({ ...template.fields[7], id: template.fields[0].id });

    expect(loadTemplateYaml(yamlOf(template))).toEqual({
      ok: false,
      stage: "references",
      issues: [{
        code: "duplicate-field-id",
        path: "/fields/8/id",
        relatedPaths: ["/fields/0/id"],
      }],
    });
  });

  it("accepts bounded uncertainty while review is pending", () => {
    const template = structuredClone(minimalTemplateFixture) as any;
    template.review = {
      status: "pending",
      uncertainties: [{
        path: "/fields/0/required",
        code: "source-ambiguous",
        question: "Il campo deve essere obbligatorio?",
      }],
    };

    expect(loadTemplateYaml(yamlOf(template)).ok).toBe(true);
  });

  it("blocks approval with unresolved uncertainty without exposing its question", () => {
    const privateQuestion = "PRIVATE-QUESTION-CONTENT";
    const template = structuredClone(minimalTemplateFixture) as any;
    template.review.uncertainties = [{
      path: "/fields/0/required",
      code: "source-ambiguous",
      question: privateQuestion,
    }];

    const result = loadTemplateYaml(yamlOf(template));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.stage).toBe("structure");
      expect(result.issues).toContainEqual({
        code: "schema-max-items",
        path: "/review/uncertainties",
      });
    }
    expect(JSON.stringify(result)).not.toContain(privateQuestion);
  });

  it("fails structurally when unique string lists contain objects", () => {
    const privateValue = "PRIVATE-INVALID-GUIDANCE";
    const template = structuredClone(minimalTemplateFixture) as any;
    template.fields[0].guidance.validExamples = [
      { text: privateValue },
      { text: "another invalid object" },
    ];

    const result = loadTemplateYaml(yamlOf(template));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.stage).toBe("structure");
    expect(JSON.stringify(result)).not.toContain(privateValue);
  });
});
