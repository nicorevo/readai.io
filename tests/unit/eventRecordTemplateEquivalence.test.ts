// ai-generated: Codex | human-reviewed: yes | date: 2026-07-28
import { describe, expect, it } from "vitest";
import { getTemplate } from "../../src/lib/templates";
import { eventRecordTemplate } from "../../src/lib/templates/demo";

const validInput = {
  title: "  Incontro mensile  ",
  date: "2026-07-23",
  location: "  Sala verde  ",
  description: "  Aggiornamento del gruppo.  ",
  participants: ["  Partecipante A  ", "Partecipante A", "Partecipante B"],
};

describe("event-record declarative equivalence", () => {
  it("activates the approved declarative adapter while retaining the legacy export", async () => {
    const { eventRecordDeclarativeAdapter } = await import(
      "../../src/lib/templates/eventRecordDeclarativeAdapter"
    );

    expect(getTemplate("event-record")).toBe(eventRecordDeclarativeAdapter);
    expect(eventRecordTemplate.id).toBe("event-record");
  });

  it("matches identity, fields, and independent initial state", async () => {
    const { eventRecordDeclarativeAdapter: declarative } = await import(
      "../../src/lib/templates/eventRecordDeclarativeAdapter"
    );

    expect(declarative).toMatchObject({
      id: eventRecordTemplate.id,
      version: eventRecordTemplate.version,
      language: eventRecordTemplate.language,
      title: eventRecordTemplate.title,
      description: eventRecordTemplate.description,
      fields: eventRecordTemplate.fields,
    });
    const legacyState = eventRecordTemplate.createInitialState();
    const declarativeState = declarative.createInitialState();
    expect(declarativeState).toEqual(legacyState);
    expect(declarativeState).not.toBe(legacyState);
    expect(declarative.createInitialState().participants).not.toBe(declarativeState.participants);
  });

  it.each([
    ["title", "  Evento  ", "set"],
    ["location", "  Sala  ", "set"],
    ["description", "  ", "set"],
    ["date", "2024-02-29", "set"],
    ["participants", [" A ", "A", "B"], "set"],
    ["participants", " A ", "item"],
    ["unknown", "value", "set"],
    ["title", " ", "set"],
    ["date", "29/02/2024", "set"],
    ["participants", ["A", 2], "set"],
  ] as const)("matches field normalization %#", async (field, value, mode) => {
    const { eventRecordDeclarativeAdapter: declarative } = await import(
      "../../src/lib/templates/eventRecordDeclarativeAdapter"
    );
    expect(declarative.normalizeFieldValue(field, value, mode))
      .toEqual(eventRecordTemplate.normalizeFieldValue(field, value, mode));
  });

  it.each([
    validInput,
    { ...validInput, description: "", participants: [] },
    { ...validInput, title: " " },
    { ...validInput, date: "2026-02-29" },
    { ...validInput, location: 42 },
    { ...validInput, participants: ["A", " "] },
    { ...validInput, constructor: "not allowed" },
    null,
  ])("matches complete validation %#", async (input) => {
    const { eventRecordDeclarativeAdapter: declarative } = await import(
      "../../src/lib/templates/eventRecordDeclarativeAdapter"
    );
    expect(declarative.validate(input)).toEqual(eventRecordTemplate.validate(input));
  });

  it("ignores inherited required values at the trust boundary", async () => {
    const { eventRecordDeclarativeAdapter: declarative } = await import(
      "../../src/lib/templates/eventRecordDeclarativeAdapter"
    );
    const input = Object.create({
      title: "Titolo ereditato",
      date: "2026-07-28",
      location: "Luogo ereditato",
    }) as Record<string, unknown>;

    expect(declarative.validate(input)).toEqual(eventRecordTemplate.validate(input));
    expect(declarative.validate(input)).toEqual({
      ok: false,
      issues: [
        { field: "title", code: "required" },
        { field: "date", code: "required" },
        { field: "location", code: "required" },
      ],
    });
  });

  it("matches the legacy behavior at every declared maximum", async () => {
    const { eventRecordDeclarativeAdapter: declarative } = await import(
      "../../src/lib/templates/eventRecordDeclarativeAdapter"
    );
    const input = {
      title: "T".repeat(100_000),
      date: "2026-07-28",
      location: "L".repeat(100_000),
      description: "D".repeat(100_000),
      participants: Array.from({ length: 1_000 }, () => "P".repeat(10_000)),
    };

    expect(declarative.validate(input)).toEqual(eventRecordTemplate.validate(input));
  });

  it.each([
    ["title", { ...validInput, title: "T".repeat(100_001) }],
    ["description", { ...validInput, description: "D".repeat(100_001) }],
    ["participants-count", {
      ...validInput,
      participants: Array.from({ length: 1_001 }, (_, index) => `P${index}`),
    }],
    ["participant-length", {
      ...validInput,
      participants: ["P".repeat(10_001)],
    }],
  ])("hardens over-limit input without changing the legacy implementation: %s", async (_case, input) => {
    const { eventRecordDeclarativeAdapter: declarative } = await import(
      "../../src/lib/templates/eventRecordDeclarativeAdapter"
    );

    expect(eventRecordTemplate.validate(input).ok).toBe(true);
    expect(declarative.validate(input).ok).toBe(false);
  });

  it.each([
    {
      title: "Incontro mensile",
      date: "2026-07-23",
      location: "Sala verde",
      description: "",
      participants: [],
    },
    validInput,
    {
      title: "# <script>\nTitolo |",
      date: "2024-02-29",
      location: "<img src=x> | sede",
      description: "**testo**\n<script>",
      participants: ["[link](javascript:x)", "A | B"],
    },
  ])("compiles byte-identical Markdown %#", async (input) => {
    const { eventRecordDeclarativeAdapter: declarative } = await import(
      "../../src/lib/templates/eventRecordDeclarativeAdapter"
    );
    const legacy = eventRecordTemplate.validate(input);
    const migrated = declarative.validate(input);
    expect(legacy.ok).toBe(true);
    expect(migrated.ok).toBe(true);
    if (!legacy.ok || !migrated.ok) return;

    const expected = eventRecordTemplate.compile(legacy.value);
    expect(declarative.compile(migrated.value)).toBe(expected);
    expect(declarative.compile(migrated.value)).toBe(expected);
  });

  it("rejects unvalidated state and freezes validated output", async () => {
    const { eventRecordDeclarativeAdapter: declarative } = await import(
      "../../src/lib/templates/eventRecordDeclarativeAdapter"
    );
    expect(() => declarative.compile(validInput as never))
      .toThrowError("Expected validated event-record state");

    const validated = declarative.validate(validInput);
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(Object.isFrozen(validated.value)).toBe(true);
    expect(Object.isFrozen(validated.value.participants)).toBe(true);
  });
});
