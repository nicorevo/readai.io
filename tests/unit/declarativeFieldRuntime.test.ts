// ai-generated: Codex | human-reviewed: yes | date: 2026-07-28
import { describe, expect, it } from "vitest";
import { loadTemplateYaml } from "../../src/lib/template-runtime/templateLoader";
import {
  createRuntimeState,
  setRuntimeFieldValue,
} from "../../src/lib/template-runtime/declarativeFieldRuntime";
import { maximalTemplateFixture } from "../fixtures/templates/schema-v1-fixtures";

function validated(candidate: object) {
  const loaded = loadTemplateYaml(JSON.stringify(candidate));
  if (!loaded.ok) throw new Error("fixture must load");
  return loaded.value;
}

function template() {
  return validated(maximalTemplateFixture);
}

describe("declarative field runtime", () => {
  it("creates a deeply frozen empty state", () => {
    const state = createRuntimeState();

    expect(state).toEqual({ values: {}, skippedFieldIds: [] });
    expect(Object.isFrozen(state)).toBe(true);
    expect(Object.isFrozen(state.values)).toBe(true);
    expect(Object.isFrozen(state.skippedFieldIds)).toBe(true);
  });

  it("trims and bounds strings without mutating the previous state", () => {
    const initial = createRuntimeState();
    const accepted = setRuntimeFieldValue(template(), initial, "title", "  Evento  ", {
      mode: "set",
      referenceDate: "2026-07-28",
    });

    expect(accepted).toMatchObject({ ok: true, state: { values: { title: "Evento" } } });
    expect(initial.values).toEqual({});
    if (accepted.ok) expect(Object.isFrozen(accepted.state.values)).toBe(true);

    const rejected = setRuntimeFieldValue(template(), initial, "title", "", {
      mode: "set",
      referenceDate: "2026-07-28",
    });
    expect(rejected).toEqual({ ok: false, issues: [{ field: "title", code: "required" }] });
    expect(Object.isFrozen(rejected.issues)).toBe(true);
  });

  it.each([
    ["0004-02-29", "0004-02-29"],
    ["2026-07-28", "2026-07-28"],
    ["28/07/2026", "2026-07-28"],
    ["oggi", "2026-07-28"],
    ["DOMANI", "2026-07-29"],
  ])("normalizes supported date %s", (candidate, canonical) => {
    const result = setRuntimeFieldValue(template(), createRuntimeState(), "event-date", candidate, {
      mode: "set",
      referenceDate: "2026-07-28",
    });
    expect(result).toMatchObject({ ok: true, state: { values: { "event-date": canonical } } });
  });

  it.each(["2026-02-30", "30/02/2026", "ieri", "28-07-2026"]) (
    "rejects unsupported or impossible date %s",
    (candidate) => {
      const result = setRuntimeFieldValue(template(), createRuntimeState(), "event-date", candidate, {
        mode: "set",
        referenceDate: "2026-07-28",
      });
      expect(result).toEqual({ ok: false, issues: [{ field: "event-date", code: "invalid-format" }] });
    },
  );

  it("rejects a relative date that would leave the four-digit canonical range", () => {
    const result = setRuntimeFieldValue(template(), createRuntimeState(), "event-date", "domani", {
      mode: "set",
      referenceDate: "9999-12-31",
    });

    expect(result).toEqual({ ok: false, issues: [{ field: "event-date", code: "invalid-format" }] });
  });

  it("matches case-insensitive enums and returns the declared option", () => {
    const result = setRuntimeFieldValue(template(), createRuntimeState(), "category", "  privato ", {
      mode: "set",
      referenceDate: "2026-07-28",
    });

    expect(result).toMatchObject({ ok: true, state: { values: { category: "Privato" } } });
  });

  it("rejects unknown fields, wrong modes, types, and enum options categorically", () => {
    const state = createRuntimeState();
    const options = { mode: "set" as const, referenceDate: "2026-07-28" };

    expect(setRuntimeFieldValue(template(), state, "missing", "x", options))
      .toEqual({ ok: false, issues: [{ field: "missing", code: "unknown-field" }] });
    expect(setRuntimeFieldValue(template(), state, "title", 7, options))
      .toEqual({ ok: false, issues: [{ field: "title", code: "invalid-type" }] });
    expect(setRuntimeFieldValue(template(), state, "title", "x", { ...options, mode: "item" }))
      .toEqual({ ok: false, issues: [{ field: "title", code: "invalid-type" }] });
    expect(setRuntimeFieldValue(template(), state, "category", "Sconosciuto", options))
      .toEqual({ ok: false, issues: [{ field: "category", code: "invalid-option" }] });
  });

  it("replaces and appends bounded string-list values immutably", () => {
    const initial = createRuntimeState();
    const set = setRuntimeFieldValue(template(), initial, "participants", [" Ada ", "Bruno"], {
      mode: "set",
      referenceDate: "2026-07-28",
    });
    expect(set).toMatchObject({ ok: true, state: { values: { participants: ["Ada", "Bruno"] } } });
    if (!set.ok) return;

    const appended = setRuntimeFieldValue(template(), set.state, "participants", " Carla ", {
      mode: "item",
      referenceDate: "2026-07-28",
    });
    expect(appended).toMatchObject({
      ok: true,
      state: { values: { participants: ["Ada", "Bruno", "Carla"] } },
    });
    expect(set.state.values.participants).toEqual(["Ada", "Bruno"]);
    if (appended.ok) expect(Object.isFrozen(appended.state.values.participants)).toBe(true);
  });

  it("rejects invalid string-list shapes and cardinality", () => {
    const options = { mode: "set" as const, referenceDate: "2026-07-28" };
    expect(setRuntimeFieldValue(template(), createRuntimeState(), "participants", "Ada", options))
      .toEqual({ ok: false, issues: [{ field: "participants", code: "invalid-type" }] });
    expect(setRuntimeFieldValue(template(), createRuntimeState(), "participants", [""], options))
      .toEqual({ ok: false, issues: [{ field: "participants", code: "too-short" }] });
    expect(setRuntimeFieldValue(
      template(),
      createRuntimeState(),
      "participants",
      Array.from({ length: 101 }, () => "Persona"),
      options,
    )).toEqual({ ok: false, issues: [{ field: "participants", code: "too-many-items" }] });
  });

  it.each([
    ["SÌ", true],
    [" si ", true],
    ["No", false],
  ])("normalizes declared boolean label %s", (candidate, canonical) => {
    const result = setRuntimeFieldValue(template(), createRuntimeState(), "remote", candidate, {
      mode: "set",
      referenceDate: "2026-07-28",
    });
    expect(result).toMatchObject({ ok: true, state: { values: { remote: canonical } } });
  });

  it("accepts strict safe integers and rejects decimal or exponent syntax", () => {
    const options = { mode: "set" as const, referenceDate: "2026-07-28" };
    expect(setRuntimeFieldValue(template(), createRuntimeState(), "capacity", "120", options))
      .toMatchObject({ ok: true, state: { values: { capacity: 120 } } });
    expect(setRuntimeFieldValue(template(), createRuntimeState(), "capacity", "1e2", options))
      .toEqual({ ok: false, issues: [{ field: "capacity", code: "invalid-format" }] });
    expect(setRuntimeFieldValue(template(), createRuntimeState(), "capacity", 1.2, options))
      .toEqual({ ok: false, issues: [{ field: "capacity", code: "invalid-type" }] });
    expect(setRuntimeFieldValue(template(), createRuntimeState(), "capacity", 100001, options))
      .toEqual({ ok: false, issues: [{ field: "capacity", code: "out-of-range" }] });
  });

  it("accepts strict Italian decimals and enforces decimal places", () => {
    const options = { mode: "set" as const, referenceDate: "2026-07-28" };
    expect(setRuntimeFieldValue(template(), createRuntimeState(), "cost", "12,30", options))
      .toMatchObject({ ok: true, state: { values: { cost: 12.3 } } });
    expect(setRuntimeFieldValue(template(), createRuntimeState(), "cost", "12.30", options))
      .toEqual({ ok: false, issues: [{ field: "cost", code: "invalid-format" }] });
    expect(setRuntimeFieldValue(template(), createRuntimeState(), "cost", "12,345", options))
      .toEqual({ ok: false, issues: [{ field: "cost", code: "too-many-decimals" }] });
    expect(setRuntimeFieldValue(template(), createRuntimeState(), "cost", Number.NaN, options))
      .toEqual({ ok: false, issues: [{ field: "cost", code: "invalid-type" }] });
  });

  it("rejects decimals whose declared scale cannot be represented safely", () => {
    const candidate = structuredClone(maximalTemplateFixture);
    const cost = candidate.fields.find(({ id }) => id === "cost")!;
    cost.validation.maximum = 1_000_000_000_000;
    cost.validation.decimalPlaces = 6;

    expect(setRuntimeFieldValue(
      validated(candidate),
      createRuntimeState(),
      "cost",
      "999999999999,999999",
      { mode: "set", referenceDate: "2026-07-28" },
    )).toEqual({ ok: false, issues: [{ field: "cost", code: "out-of-range" }] });
  });
});
