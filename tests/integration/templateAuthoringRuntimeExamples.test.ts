// ai-generated: Codex | human-reviewed: yes | date: 2026-08-03
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  createRuntimeState,
  setRuntimeFieldValue,
  type RuntimeState,
} from "../../src/lib/template-runtime/declarativeFieldRuntime";
import { compileRuntimeMarkdown } from "../../src/lib/template-runtime/declarativeMarkdownCompiler";
import {
  evaluateTemplateProgression,
  skipRuntimeField,
} from "../../src/lib/template-runtime/declarativeTemplateProgression";
import { loadTemplateYaml } from "../../src/lib/template-runtime/templateLoader";

const examplesRoot = join(process.cwd(), "prompts/template-authoring/v1/examples");

function loadExample(directory: string) {
  const source = readFileSync(join(examplesRoot, directory, "template.yaml"), "utf8");
  const loaded = loadTemplateYaml(source);
  if (!loaded.ok) throw new Error(`Example ${directory} must load: ${loaded.stage}`);
  return loaded.value;
}

function setField(
  template: ReturnType<typeof loadExample>,
  state: RuntimeState,
  fieldId: string,
  candidate: unknown,
): RuntimeState {
  const result = setRuntimeFieldValue(template, state, fieldId, candidate, {
    mode: "set",
    referenceDate: "2026-08-02",
  });
  if (!result.ok) throw new Error(`Field ${fieldId} must normalize: ${JSON.stringify(result.issues)}`);
  return result.state;
}

function skipField(
  template: ReturnType<typeof loadExample>,
  state: RuntimeState,
  fieldId: string,
): RuntimeState {
  const result = skipRuntimeField(template, state, fieldId);
  if (!result.ok) throw new Error(`Field ${fieldId} must be skippable`);
  return result.state;
}

describe("template authoring examples at generic runtime", () => {
  it("completes the minimal linear template in YAML order and compiles Markdown", () => {
    const template = loadExample("01-minimal-linear");
    let state = createRuntimeState();

    expect(evaluateTemplateProgression(template, state).nextFieldId).toBe("title");
    state = setField(template, state, "title", "Assemblea pubblica sul quartiere");
    state = setField(template, state, "event-date", "15/09/2026");
    state = setField(template, state, "location", "Sala civica, Bologna");

    expect(evaluateTemplateProgression(template, state)).toMatchObject({ complete: true });
    expect(compileRuntimeMarkdown(template, state)).toEqual({
      ok: true,
      markdown: "# Assemblea pubblica sul quartiere\n\n| Data | Luogo |\n| --- | --- |\n| 2026-09-15 | Sala civica, Bologna |\n",
    });
  });

  it.each([
    {
      mode: "Online",
      activeField: "connection-instructions",
      hiddenField: "venue",
      value: "Il collegamento sarà inviato agli iscritti via email.",
      section: "## Collegamento",
      hiddenSection: "## Sede",
    },
    {
      mode: "In presenza",
      activeField: "venue",
      hiddenField: "connection-instructions",
      value: "Auditorium civico, Parma",
      section: "## Sede",
      hiddenSection: "## Collegamento",
    },
  ])("follows the $mode conditional branch and output", ({ mode, activeField, hiddenField, value, section, hiddenSection }) => {
    const template = loadExample("02-optional-conditional");
    let state = createRuntimeState();
    state = setField(template, state, "seminar-name", "Strategie per la mobilità sostenibile");
    state = setField(template, state, "delivery-mode", mode.toLocaleLowerCase("it-IT"));

    const branch = evaluateTemplateProgression(template, state);
    expect(branch.visibleFieldIds).toContain(activeField);
    expect(branch.visibleFieldIds).not.toContain(hiddenField);
    expect(branch.requiredFieldIds).toContain(activeField);
    state = setField(template, state, activeField, value);
    state = skipField(template, state, "organization-notes");

    expect(evaluateTemplateProgression(template, state).complete).toBe(true);
    const compiled = compileRuntimeMarkdown(template, state);
    expect(compiled).toMatchObject({ ok: true });
    if (compiled.ok) {
      expect(compiled.markdown).toContain(section);
      expect(compiled.markdown).not.toContain(hiddenSection);
    }
  });

  it("enforces cross-field rules then compiles the structured template", () => {
    const template = loadExample("03-structured-cross-field");
    let state = createRuntimeState();
    state = setField(template, state, "project-name", "Quartieri verdi 2030");
    state = setField(template, state, "start-date", "01/10/2026");
    state = setField(template, state, "end-date", "30/09/2025");

    expect(evaluateTemplateProgression(template, state).issues).toContainEqual({
      field: "end-date",
      code: "rule-violation",
    });
    state = setField(template, state, "end-date", "30/09/2027");
    state = skipField(template, state, "contact-email");
    state = skipField(template, state, "contact-phone");
    expect(evaluateTemplateProgression(template, state).issues).toContainEqual({
      field: "contact-email",
      code: "rule-violation",
    });

    state = setField(template, state, "contact-email", "progetto@example.test");
    state = setField(template, state, "milestones", ["Consultazione dei residenti", "Avvio dei lavori pilota"]);
    state = setField(template, state, "planned-budget", "125000,50");

    expect(evaluateTemplateProgression(template, state)).toMatchObject({ complete: true, issues: [] });
    const compiled = compileRuntimeMarkdown(template, state);
    expect(compiled).toMatchObject({ ok: true });
    if (compiled.ok) {
      expect(compiled.markdown).toContain("| 2026-10-01 | 2027-09-30 |");
      expect(compiled.markdown).toContain("- Consultazione dei residenti");
      expect(compiled.markdown).toContain("**Budget previsto:** 125000&#46;5");
    }
  });

  it("completes the structured template when the approved optional budget is omitted", () => {
    const template = loadExample("03-structured-cross-field");
    let state = createRuntimeState();
    state = setField(template, state, "project-name", "Quartieri verdi 2030");
    state = setField(template, state, "start-date", "01/10/2026");
    state = setField(template, state, "end-date", "30/09/2027");
    state = setField(template, state, "contact-email", "progetto@example.test");
    state = skipField(template, state, "contact-phone");
    state = skipField(template, state, "milestones");
    state = skipField(template, state, "planned-budget");

    expect(evaluateTemplateProgression(template, state)).toMatchObject({
      complete: true,
      issues: [],
    });
    const compiled = compileRuntimeMarkdown(template, state);
    expect(compiled).toMatchObject({ ok: true });
    if (compiled.ok) {
      expect(compiled.markdown).not.toContain("Budget previsto");
    }
  });
});
