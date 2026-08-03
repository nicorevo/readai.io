// ai-generated: Codex | human-reviewed: yes | date: 2026-07-28
import { describe, expect, it } from "vitest";
import { compileRuntimeMarkdown } from "../../src/lib/template-runtime/declarativeMarkdownCompiler";
import {
  createRuntimeState,
  setRuntimeFieldValue,
  type RuntimeState,
} from "../../src/lib/template-runtime/declarativeFieldRuntime";
import { skipRuntimeField } from "../../src/lib/template-runtime/declarativeTemplateProgression";
import { loadTemplateYaml } from "../../src/lib/template-runtime/templateLoader";
import { maximalTemplateFixture, minimalTemplateFixture } from "../fixtures/templates/schema-v1-fixtures";

function load(candidate: object) {
  const result = loadTemplateYaml(JSON.stringify(candidate));
  if (!result.ok) throw new Error(`fixture must load: ${result.stage}`);
  return result.value;
}

function set(template: ReturnType<typeof load>, state: RuntimeState, field: string, value: unknown): RuntimeState {
  const result = setRuntimeFieldValue(template, state, field, value, {
    mode: "set",
    referenceDate: "2026-07-28",
  });
  if (!result.ok) throw new Error(`field must normalize: ${field}`);
  return result.state;
}

describe("declarative Markdown compiler", () => {
  it("rejects an incomplete runtime state categorically", () => {
    const result = compileRuntimeMarkdown(load(minimalTemplateFixture), createRuntimeState());

    expect(result).toEqual({ ok: false, code: "incomplete-state" });
    expect(Object.isFrozen(result)).toBe(true);
  });

  it("compiles every block with contextual escaping and stable bytes", () => {
    const template = load({
      ...maximalTemplateFixture,
      rules: [],
      output: { format: "markdown", blocks: [
        { type: "heading", level: 1, field: "title" },
        { type: "heading", level: 2, text: "Riepilogo" },
        { type: "paragraph", text: "Test *statico*" },
        { type: "paragraph", field: "title" },
        { type: "label-value", label: "Data | evento", field: "event-date" },
        { type: "table", columns: [
          { header: "Categoria", field: "category" },
          { header: "Capienza", field: "capacity" },
        ] },
        { type: "list", style: "ordered", field: "participants" },
        { type: "list", style: "unordered", field: "participants" },
        { type: "label-value", label: "Remoto", field: "remote" },
        { type: "conditional-section", title: "Costi", condition: {
          field: "cost", operator: "is-not-empty",
        }, blocks: [{ type: "label-value", label: "Costo", field: "cost" }] },
      ] },
    });
    let state = createRuntimeState();
    state = set(template, state, "title", "Evento # <script>\nRiga |");
    state = set(template, state, "event-date", "28/07/2026");
    state = set(template, state, "end-date", "29/07/2026");
    state = set(template, state, "category", "Privato");
    state = set(template, state, "participants", ["Ada *", "<Bob>"]);
    state = set(template, state, "remote", "no");
    state = set(template, state, "capacity", "20");
    state = set(template, state, "cost", "12,30");

    const expected = [
      "# Evento &#35; &#60;script&#62; Riga &#124;",
      "",
      "## Riepilogo",
      "",
      "Test &#42;statico&#42;",
      "",
      "Evento &#35; &#60;script&#62; Riga &#124;",
      "",
      "**Data &#124; evento:** 2026-07-28",
      "",
      "| Categoria | Capienza |",
      "| --- | --- |",
      "| Privato | 20 |",
      "",
      "1. Ada &#42;",
      "2. &#60;Bob&#62;",
      "",
      "- Ada &#42;",
      "- &#60;Bob&#62;",
      "",
      "**Remoto:** No",
      "",
      "## Costi",
      "",
      "**Costo:** 12&#46;3",
      "",
    ].join("\n");
    const first = compileRuntimeMarkdown(template, state);
    const second = compileRuntimeMarkdown(template, state);

    expect(first).toEqual({ ok: true, markdown: expected });
    expect(second).toEqual(first);
  });

  it("omits absent optional blocks, empty lists, and false conditional sections", () => {
    const notes = { ...minimalTemplateFixture.fields[0], id: "notes", required: false, question: "Note?" };
    const participants = maximalTemplateFixture.fields.find(({ id }) => id === "participants")!;
    const template = load({
      ...minimalTemplateFixture,
      fields: [minimalTemplateFixture.fields[0], notes, participants],
      output: { format: "markdown", blocks: [
        { type: "heading", level: 1, field: "title" },
        { type: "paragraph", field: "notes" },
        { type: "list", style: "unordered", field: "participants" },
        { type: "conditional-section", title: "Note", condition: {
          field: "notes", operator: "is-not-empty",
        }, blocks: [{ type: "paragraph", field: "notes" }] },
      ] },
    });
    let state = set(template, createRuntimeState(), "title", "Solo titolo");
    const skippedNotes = skipRuntimeField(template, state, "notes");
    if (!skippedNotes.ok) throw new Error("notes must skip");
    state = skippedNotes.state;
    const skippedParticipants = skipRuntimeField(template, state, "participants");
    if (!skippedParticipants.ok) throw new Error("participants must skip");

    expect(compileRuntimeMarkdown(template, skippedParticipants.state)).toEqual({
      ok: true,
      markdown: "# Solo titolo\n",
    });
  });
});
