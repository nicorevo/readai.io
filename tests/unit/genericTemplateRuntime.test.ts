// ai-generated: Codex | human-reviewed: yes | date: 2026-07-31
import { describe, expect, it } from "vitest";
import source from "../fixtures/templates/generic-runtime.yaml?raw";
import { loadTemplateYaml } from "../../src/lib/template-runtime/templateLoader";
import { createRuntimeState, setRuntimeFieldValue } from "../../src/lib/template-runtime/declarativeFieldRuntime";
import { evaluateTemplateProgression } from "../../src/lib/template-runtime/declarativeTemplateProgression";
import { compileRuntimeMarkdown } from "../../src/lib/template-runtime/declarativeMarkdownCompiler";

function loadGenericTemplate() {
  const result = loadTemplateYaml(source);
  if (!result.ok) throw new Error(`generic fixture must load: ${result.stage}`);
  return result.value;
}

function setField(
  template: ReturnType<typeof loadGenericTemplate>,
  state: ReturnType<typeof createRuntimeState>,
  fieldId: string,
  value: unknown,
) {
  const result = setRuntimeFieldValue(template, state, fieldId, value, {
    mode: "set",
    referenceDate: "2026-07-31",
  });
  if (!result.ok) throw new Error(`generic field must normalize: ${fieldId}`);
  return result.state;
}

describe("generic YAML template runtime", () => {
  it("loads a non-event template without domain field assumptions", () => {
    const template = loadGenericTemplate();

    expect(template.template.id).toBe("project-brief");
    expect(template.fields.map(({ id }) => id)).toEqual([
      "priority",
      "project-name",
      "owner",
      "milestones",
    ]);
  });

  it("follows declared order and conditional visibility", () => {
    const template = loadGenericTemplate();
    let state = createRuntimeState();
    state = setField(template, state, "priority", "Alta");

    expect(evaluateTemplateProgression(template, state)).toMatchObject({
      nextFieldId: "project-name",
      visibleFieldIds: ["priority", "project-name", "owner", "milestones"],
    });

    state = setField(template, state, "project-name", "  Aurora  ");
    expect(evaluateTemplateProgression(template, state).nextFieldId).toBe("owner");
  });

  it("compiles generic output blocks byte-stably", () => {
    const template = loadGenericTemplate();
    let state = createRuntimeState();
    state = setField(template, state, "priority", "Alta");
    state = setField(template, state, "project-name", "Aurora");
    state = setField(template, state, "owner", "Ada");
    state = setField(template, state, "milestones", ["Design", "Delivery"]);

    expect(evaluateTemplateProgression(template, state).complete).toBe(true);
    const first = compileRuntimeMarkdown(template, state);
    const second = compileRuntimeMarkdown(template, state);

    expect(first).toEqual(second);
    expect(first).toEqual({
      ok: true,
      markdown: "# Aurora\n\nRiepilogo operativo\n\n**Priorità:** Alta\n\n| Campo | Valore |\n| --- | --- |\n| Ada | Alta |\n\n**Responsabile:** Ada\n\n## Traguardi\n\n- Design\n- Delivery\n",
    });
  });
});
