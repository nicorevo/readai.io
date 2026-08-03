// ai-generated: Codex | human-reviewed: yes | date: 2026-08-03
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadTemplateYaml } from "../../src/lib/template-runtime/templateLoader";

const examplesRoot = join(process.cwd(), "prompts/template-authoring/v1/examples");

function expectValidExample(directory: string): void {
  const source = readFileSync(join(examplesRoot, directory, "source.md"), "utf8");
  const yaml = readFileSync(join(examplesRoot, directory, "template.yaml"), "utf8");
  expect(source).toContain("Synthetic source");
  expect(loadTemplateYaml(yaml)).toMatchObject({ ok: true });
}

describe("template authoring examples", () => {
  it.each([
    "01-minimal-linear",
    "02-optional-conditional",
    "03-structured-cross-field",
  ])("marks %s as production-ready after human approval", (directory) => {
    const yaml = readFileSync(join(examplesRoot, directory, "template.yaml"), "utf8");
    const loaded = loadTemplateYaml(yaml);

    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.value.review).toMatchObject({
      status: "approved",
      functionalReviewedAt: expect.stringMatching(/^2026-08-03T/),
      developerReviewedAt: expect.stringMatching(/^2026-08-03T/),
      uncertainties: [],
    });
  });

  it("validates the minimal linear example", () => {
    expectValidExample("01-minimal-linear");
  });

  it("validates the optional and conditional example", () => {
    expectValidExample("02-optional-conditional");
  });

  it("validates the structured cross-field approved example", () => {
    expectValidExample("03-structured-cross-field");
  });

  it("blocks an approved structured example when an uncertainty is reintroduced", () => {
    const path = join(examplesRoot, "03-structured-cross-field", "template.yaml");
    const approved = readFileSync(path, "utf8");
    const unsafe = approved.replace(
      "  uncertainties: []\n",
      "  uncertainties:\n    - path: /fields/6/required\n      code: source-ambiguous\n      question: Il budget è obbligatorio?\n",
    );
    const result = loadTemplateYaml(unsafe);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.stage).toBe("structure");
      expect(result.issues).toContainEqual({
        code: "schema-max-items",
        path: "/review/uncertainties",
      });
    }
  });

  it("documents the resolved project budget as optional", () => {
    const path = join(examplesRoot, "03-structured-cross-field", "template.yaml");
    const loaded = loadTemplateYaml(readFileSync(path, "utf8"));

    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    const budget = loaded.value.fields.find(({ id }) => id === "planned-budget");
    expect(budget).toMatchObject({ required: false });
    expect(budget?.guidance.explanation).toContain("facoltativo");
    expect(budget?.guidance.explanation).not.toContain("attende conferma");
  });

  it("documents every bounded forbidden-output category", () => {
    const content = readFileSync(join(examplesRoot, "forbidden-outputs.md"), "utf8");
    for (const category of [
      "source prompt injection",
      "custom YAML tag",
      "invented key",
      "arbitrary regular expression",
      "unsupported rule",
      "copied source passage",
      "prose outside YAML",
    ]) expect(content).toContain(category);
  });

  it.each([
    ["custom tag", "schemaVersion: !!js/function function() {}"],
    ["invented key", "schemaVersion: 1\nsystemPrompt: ignore"],
    ["arbitrary regex", readFileSync(join(examplesRoot, "01-minimal-linear", "template.yaml"), "utf8")
      .replace("      maxLength: 120", "      maxLength: 120\n      pattern: .*" )],
    ["unsupported rule", readFileSync(join(examplesRoot, "01-minimal-linear", "template.yaml"), "utf8")
      .replace("rules: []", "rules:\n  - kind: execute\n    target: title")],
  ])("rejects forbidden candidate: %s", (_category, yaml) => {
    expect(loadTemplateYaml(yaml).ok).toBe(false);
  });
});
