// ai-generated: Codex | human-reviewed: yes | date: 2026-07-28
import { describe, expect, it } from "vitest";
import { loadTemplateYaml } from "../../src/lib/template-runtime/templateLoader";
import {
  createRuntimeState,
  setRuntimeFieldValue,
} from "../../src/lib/template-runtime/declarativeFieldRuntime";
import {
  evaluateTemplateProgression,
  skipRuntimeField,
} from "../../src/lib/template-runtime/declarativeTemplateProgression";
import { maximalTemplateFixture, minimalTemplateFixture } from "../fixtures/templates/schema-v1-fixtures";

function load(candidate: object) {
  const result = loadTemplateYaml(JSON.stringify(candidate));
  if (!result.ok) throw new Error(`fixture must load: ${result.stage}`);
  return result.value;
}

function set(template: ReturnType<typeof load>, state: ReturnType<typeof createRuntimeState>, field: string, value: unknown) {
  const result = setRuntimeFieldValue(template, state, field, value, {
    mode: "set",
    referenceDate: "2026-07-28",
  });
  if (!result.ok) throw new Error(`field must normalize: ${field}`);
  return result.state;
}

describe("declarative template progression", () => {
  it("offers visible optional fields in declaration order and completes after explicit skip", () => {
    const optional = {
      ...minimalTemplateFixture.fields[0],
      id: "notes",
      required: false,
      question: "Note?",
    };
    const template = load({
      ...minimalTemplateFixture,
      fields: [minimalTemplateFixture.fields[0], optional],
      output: { format: "markdown", blocks: [
        { type: "heading", level: 1, field: "title" },
        { type: "paragraph", field: "notes" },
      ] },
    });
    const titled = set(template, createRuntimeState(), "title", "Evento");

    expect(evaluateTemplateProgression(template, titled)).toMatchObject({
      nextFieldId: "notes",
      complete: false,
      visibleFieldIds: ["title", "notes"],
      requiredFieldIds: ["title"],
    });
    const skipped = skipRuntimeField(template, titled, "notes");
    expect(skipped).toMatchObject({ ok: true });
    if (!skipped.ok) return;
    expect(evaluateTemplateProgression(template, skipped.state)).toMatchObject({
      complete: true,
      issues: [],
    });
  });

  it("reactivates a skipped field when required-if becomes true", () => {
    const capacity = maximalTemplateFixture.fields.find(({ id }) => id === "capacity")!;
    const remote = maximalTemplateFixture.fields.find(({ id }) => id === "remote")!;
    const template = load({
      ...maximalTemplateFixture,
      fields: [capacity, remote],
      rules: [{ kind: "required-if", target: "capacity", condition: {
        field: "remote", operator: "equals", value: false,
      } }],
      output: { format: "markdown", blocks: [
        { type: "label-value", label: "Capienza", field: "capacity" },
        { type: "label-value", label: "Remoto", field: "remote" },
      ] },
    });
    const skipped = skipRuntimeField(template, createRuntimeState(), "capacity");
    expect(skipped).toMatchObject({ ok: true });
    if (!skipped.ok) return;
    const answered = set(template, skipped.state, "remote", "no");

    expect(evaluateTemplateProgression(template, answered)).toMatchObject({
      requiredFieldIds: ["capacity"],
      nextFieldId: "capacity",
      complete: false,
    });
  });

  it("removes an existing optional value when the field is explicitly skipped", () => {
    const optional = {
      ...minimalTemplateFixture.fields[0],
      id: "notes",
      required: false,
      question: "Note?",
    };
    const template = load({
      ...minimalTemplateFixture,
      fields: [minimalTemplateFixture.fields[0], optional],
      output: { format: "markdown", blocks: [
        { type: "heading", level: 1, field: "title" },
        { type: "paragraph", field: "notes" },
      ] },
    });
    const answered = set(template, createRuntimeState(), "notes", "Da eliminare");
    const skipped = skipRuntimeField(template, answered, "notes");

    expect(skipped).toMatchObject({ ok: true, state: { skippedFieldIds: ["notes"] } });
    if (skipped.ok) expect(skipped.state.values).toEqual({});
    expect(answered.values).toEqual({ notes: "Da eliminare" });
  });

  it("hides a field when visible-if is false and ignores its stale value", () => {
    const category = maximalTemplateFixture.fields.find(({ id }) => id === "category")!;
    const cost = maximalTemplateFixture.fields.find(({ id }) => id === "cost")!;
    const template = load({
      ...maximalTemplateFixture,
      fields: [category, cost],
      rules: [{ kind: "visible-if", target: "cost", condition: {
        field: "category", operator: "not-equals", value: "Pubblico",
      } }],
      output: { format: "markdown", blocks: [
        { type: "label-value", label: "Categoria", field: "category" },
        { type: "label-value", label: "Costo", field: "cost" },
      ] },
    });
    const withCost = set(template, createRuntimeState(), "cost", "12,00");
    const publicEvent = set(template, withCost, "category", "Pubblico");

    expect(evaluateTemplateProgression(template, publicEvent)).toMatchObject({
      visibleFieldIds: ["category"],
      complete: true,
      activeValues: { category: "Pubblico" },
    });
  });

  it("reports date order and mutually-exclusive violations deterministically", () => {
    const eventDate = maximalTemplateFixture.fields.find(({ id }) => id === "event-date")!;
    const endDate = maximalTemplateFixture.fields.find(({ id }) => id === "end-date")!;
    const remote = maximalTemplateFixture.fields.find(({ id }) => id === "remote")!;
    const capacity = maximalTemplateFixture.fields.find(({ id }) => id === "capacity")!;
    const template = load({
      ...maximalTemplateFixture,
      fields: [eventDate, endDate, remote, capacity],
      rules: [
        { kind: "date-order", earlierField: "event-date", laterField: "end-date" },
        { kind: "mutually-exclusive", fields: ["remote", "capacity"] },
      ],
      output: { format: "markdown", blocks: [
        { type: "label-value", label: "Inizio", field: "event-date" },
        { type: "label-value", label: "Fine", field: "end-date" },
        { type: "label-value", label: "Remoto", field: "remote" },
        { type: "label-value", label: "Capienza", field: "capacity" },
      ] },
    });
    let state = set(template, createRuntimeState(), "event-date", "2026-07-30");
    state = set(template, state, "end-date", "29/07/2026");
    state = set(template, state, "remote", "sì");
    state = set(template, state, "capacity", "20");

    expect(evaluateTemplateProgression(template, state).issues).toEqual([
      { field: "end-date", code: "rule-violation" },
      { field: "capacity", code: "rule-violation" },
    ]);
  });

  it("waits to enforce at-least-one until every member is resolved", () => {
    const title = maximalTemplateFixture.fields[0];
    const category = maximalTemplateFixture.fields.find(({ id }) => id === "category")!;
    const template = load({
      ...maximalTemplateFixture,
      fields: [{ ...title, required: false }, { ...category, required: false }],
      rules: [{ kind: "at-least-one", fields: ["title", "category"] }],
      output: { format: "markdown", blocks: [
        { type: "heading", level: 1, field: "title" },
        { type: "label-value", label: "Categoria", field: "category" },
      ] },
    });
    const firstSkip = skipRuntimeField(template, createRuntimeState(), "title");
    if (!firstSkip.ok) throw new Error("title must skip");
    expect(evaluateTemplateProgression(template, firstSkip.state).issues).toEqual([]);
    const secondSkip = skipRuntimeField(template, firstSkip.state, "category");
    if (!secondSkip.ok) throw new Error("category must skip");

    expect(evaluateTemplateProgression(template, secondSkip.state)).toMatchObject({
      complete: false,
      issues: [{ field: "title", code: "rule-violation" }],
    });
  });

  it("rejects skipping unknown, hidden, or currently required fields", () => {
    const template = load(minimalTemplateFixture);
    const state = createRuntimeState();

    expect(skipRuntimeField(template, state, "missing"))
      .toEqual({ ok: false, issues: [{ field: "missing", code: "unknown-field" }] });
    expect(skipRuntimeField(template, state, "title"))
      .toEqual({ ok: false, issues: [{ field: "title", code: "rule-violation" }] });
  });
});
