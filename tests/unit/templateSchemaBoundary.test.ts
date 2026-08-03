// ai-generated: Codex | human-reviewed: yes | date: 2026-08-02
import { describe, expect, it } from "vitest";
import { stringify } from "yaml";
import { validateTemplateStructure } from "../../src/lib/template-runtime/templateSchemaBoundary";
import { parseTemplateYaml } from "../../src/lib/template-runtime/templateYamlParser";
import {
  maximalTemplateFixture,
  minimalTemplateFixture,
} from "../fixtures/templates/schema-v1-fixtures";

describe("template schema v1 runtime boundary", () => {
  it.each([minimalTemplateFixture, maximalTemplateFixture])(
    "accepts a schema-valid fixture without mutation",
    (fixture) => {
      const original = structuredClone(fixture);
      const result = validateTemplateStructure(decodeFixture(fixture));
      expect(result).toEqual({ ok: true, value: fixture });
      if (result.ok) expect(Object.isFrozen(result.value)).toBe(true);
      expect(fixture).toEqual(original);
    },
  );

  it("maps missing properties to stable paths without values", () => {
    const candidate = structuredClone(minimalTemplateFixture) as any;
    const privateValue = candidate.template.title;
    delete candidate.template.title;
    const result = validateTemplateStructure(decodeFixture(candidate));

    expect(result).toEqual({
      ok: false,
      issues: [{ code: "schema-required", path: "/template/title" }],
    });
    expect(JSON.stringify(result)).not.toContain(privateValue);
  });

  it("maps unknown keys without returning their values", () => {
    const candidate = {
      ...minimalTemplateFixture,
      executable: "PRIVATE-EXECUTABLE-VALUE",
    };
    const result = validateTemplateStructure(decodeFixture(candidate));

    expect(result).toEqual({
      ok: false,
      issues: [{ code: "schema-unknown-key", path: "/executable" }],
    });
    expect(JSON.stringify(result)).not.toContain(candidate.executable);
  });

  it("returns deterministic sorted issues", () => {
    const candidate = structuredClone(minimalTemplateFixture) as any;
    candidate.fields = [];
    candidate.template.version = 0;
    const first = validateTemplateStructure(decodeFixture(candidate));
    const second = validateTemplateStructure(decodeFixture(candidate));

    expect(first).toEqual(second);
    expect(first).toEqual({
      ok: false,
      issues: [
        { code: "schema-min-items", path: "/fields" },
        { code: "schema-minimum", path: "/template/version" },
      ],
    });
  });

  it("preserves Ajv Unicode code-point length semantics", () => {
    const accepted = structuredClone(minimalTemplateFixture);
    accepted.template.title = "😀".repeat(160);
    expect(validateTemplateStructure(decodeFixture(accepted)).ok).toBe(true);

    const rejected = structuredClone(minimalTemplateFixture);
    rejected.template.title = "😀".repeat(161);
    expect(validateTemplateStructure(decodeFixture(rejected))).toEqual({
      ok: false,
      issues: [{ code: "schema-max-length", path: "/template/title" }],
    });
  });
});

function decodeFixture(candidate: unknown) {
  const independentJsonData = JSON.parse(JSON.stringify(candidate));
  const decoded = parseTemplateYaml(stringify(independentJsonData));
  if (!decoded.ok) throw new Error(`Fixture YAML failed: ${decoded.code}`);
  return decoded.value;
}
