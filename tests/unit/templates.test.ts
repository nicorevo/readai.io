// ai-generated: Codex | human-reviewed: yes | date: 2026-08-03
import { describe, expect, it } from "vitest";
import { renderMarkdown } from "../../src/lib/markdown";
import {
  getTemplate,
  getTemplateDefinition,
  listTemplateDefinitions,
  listTemplates,
} from "../../src/lib/templates";
import { eventRecordDeclarativeTemplate } from "../../src/lib/templates/eventRecordDeclarative";
import {
  productionTemplateDefinitions,
  requireProductionReadyTemplateDefinitions,
} from "../../src/lib/templates/productionTemplateDefinitions";
import { createTemplateDefinitionRegistry } from "../../src/lib/templateRegistry";
import type { ValidatedTemplateStructure } from "../../src/lib/template-runtime/templateSchemaBoundary";
import genericSource from "../fixtures/templates/generic-runtime.yaml?raw";
import { loadTemplateYaml } from "../../src/lib/template-runtime/templateLoader";
import { viewValidatedTemplate } from "../../src/lib/template-runtime/validatedTemplateModel";

describe("document template registry", () => {
  it("lists templates deterministically through fresh frozen arrays", () => {
    const first = listTemplates();
    const second = listTemplates();
    expect(first.map(({ id }) => id)).toEqual(["event-record"]);
    expect(Object.isFrozen(first)).toBe(true);
    expect(first).not.toBe(second);
    expect(() => (first as unknown[]).push({})).toThrow();
    expect(listTemplates().map(({ id }) => id)).toEqual(["event-record"]);
  });
  it("exposes the approved Italian event-record contract", () => {
    const template = getTemplate("event-record");

    expect(template).toBeDefined();
    expect(template).toMatchObject({
      id: "event-record",
      version: 1,
      language: "it",
      title: "Scheda evento",
    });
    expect(template?.description).toBeTruthy();
    expect(template?.fields).toEqual([
      { id: "title", kind: "string", required: true },
      { id: "date", kind: "date", required: true },
      { id: "location", kind: "string", required: true },
      { id: "description", kind: "string", required: false },
      { id: "participants", kind: "string-list", required: false },
    ]);
  });

  it("creates independent empty initial states", () => {
    const template = getTemplate("event-record");
    const first = template?.createInitialState();
    const second = template?.createInitialState();

    expect(first).toEqual({
      title: "",
      date: "",
      location: "",
      description: "",
      participants: [],
    });
    expect(second).toEqual(first);
    expect(second).not.toBe(first);
    expect(second?.participants).not.toBe(first?.participants);
  });

  it.each(["unknown", "constructor", "prototype", "__proto__"])(
    "does not fall back for the id %s",
    (id) => {
      expect(getTemplate(id)).toBeUndefined();
    },
  );
});

describe("validated template definition registry", () => {
  it.each([
    { status: "pending", uncertainties: [] },
    { status: "rejected", uncertainties: [] },
    {
      status: "approved",
      functionalReviewedAt: "2026-08-03T07:27:43Z",
      developerReviewedAt: "2026-08-03T07:27:43Z",
      uncertainties: [{ path: "/fields/0/required", code: "source-ambiguous", question: "Dubio?" }],
    },
  ])("rejects a non-production-ready review: $status", (review) => {
    const candidate = structuredClone(productionTemplateDefinitions[0]) as unknown as {
      review: unknown;
    };
    candidate.review = review;

    expect(() => requireProductionReadyTemplateDefinitions([
      candidate as ValidatedTemplateStructure,
    ])).toThrow("Template is not production-ready: meeting-card");
  });

  it("returns a frozen production-ready list without changing definition identity", () => {
    const definitions = requireProductionReadyTemplateDefinitions(
      productionTemplateDefinitions,
    );

    expect(definitions).toEqual(productionTemplateDefinitions);
    expect(definitions[0]).toBe(productionTemplateDefinitions[0]);
    expect(Object.isFrozen(definitions)).toBe(true);
  });

  it("can register validated definitions without legacy event-record adapters", () => {
    const loaded = loadTemplateYaml(genericSource);
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;

    const registry = createTemplateDefinitionRegistry([loaded.value]);
    expect(registry.get("project-brief")).toBe(loaded.value);
    expect(registry.list()).toEqual([loaded.value]);
    expect(Object.isFrozen(registry.list())).toBe(true);
    expect(registry.get("event-record")).toBeUndefined();
  });

  it("returns the already loaded frozen definition by identity", () => {
    const first = getTemplateDefinition("event-record");
    const second = getTemplateDefinition("event-record");

    expect(first).toBe(eventRecordDeclarativeTemplate);
    expect(second).toBe(first);
    expect(Object.isFrozen(first)).toBe(true);
    expect(Object.isFrozen(first?.fields)).toBe(true);
    expect(Object.isFrozen(first?.conversation)).toBe(true);
  });

  it("lists definitions deterministically through fresh frozen arrays", () => {
    const first = listTemplateDefinitions();
    const second = listTemplateDefinitions();

    expect(first.map((definition) => viewValidatedTemplate(definition).template.id)).toEqual([
      "event-record",
      "meeting-card",
      "seminar-publication",
      "project-proposal-summary",
    ]);
    expect(Object.isFrozen(first)).toBe(true);
    expect(first).not.toBe(second);
    expect(() => (first as unknown[]).push({})).toThrow();
    expect(listTemplateDefinitions()).toEqual(first);
    expect(first[0]).toBe(eventRecordDeclarativeTemplate);
    for (const definition of first) {
      const model = viewValidatedTemplate(definition);
      expect(getTemplateDefinition(model.template.id)).toBe(definition);
      expect(model.review).toMatchObject({ status: "approved", uncertainties: [] });
    }
  });

  it.each(["unknown", "constructor", "prototype", "__proto__"])(
    "does not fall back to a definition for the id %s",
    (id) => {
      expect(getTemplateDefinition(id)).toBeUndefined();
    },
  );
});

describe("event-record validation", () => {
  const validInput = {
    title: "  Incontro mensile  ",
    date: "2026-07-23",
    location: "  Sala verde  ",
    description: "  Aggiornamento del gruppo  ",
    participants: ["  Partecipante A  ", "Partecipante A", "Partecipante B"],
  };

  it("normalizes valid input without mutating or aliasing it", () => {
    const template = getTemplate("event-record");
    const original = structuredClone(validInput);
    const result = template?.validate(validInput);

    expect(result).toEqual({
      ok: true,
      value: {
        title: "Incontro mensile",
        date: "2026-07-23",
        location: "Sala verde",
        description: "Aggiornamento del gruppo",
        participants: ["Partecipante A", "Partecipante A", "Partecipante B"],
      },
    });
    expect(validInput).toEqual(original);
    if (result?.ok) {
      expect(result.value.participants).not.toBe(validInput.participants);
    }
  });

  it("omits an optional blank description", () => {
    const template = getTemplate("event-record");
    const result = template?.validate({ ...validInput, description: " \n " });

    expect(result).toMatchObject({ ok: true });
    if (result?.ok) {
      expect(result.value).not.toHaveProperty("description");
    }
  });

  it.each([
    [{ ...validInput, title: " " }, { field: "title", code: "required" }],
    [{ ...validInput, location: 42 }, { field: "location", code: "invalid-type" }],
    [{ ...validInput, date: "" }, { field: "date", code: "required" }],
    [{ ...validInput, date: "23/07/2026" }, { field: "date", code: "invalid-date" }],
    [{ ...validInput, date: "2026-02-29" }, { field: "date", code: "invalid-date" }],
    [{ ...validInput, participants: "A" }, { field: "participants", code: "invalid-type" }],
    [{ ...validInput, participants: ["A", " "] }, { field: "participants", code: "required" }],
    [{ ...validInput, participants: ["A", 2] }, { field: "participants", code: "invalid-type" }],
  ])("rejects invalid state %#", (input, issue) => {
    const result = getTemplate("event-record")?.validate(input);

    expect(result).toMatchObject({ ok: false, issues: [issue] });
  });

  it("rejects absent and unknown own fields", () => {
    const { title: _title, ...missingTitle } = validInput;
    const extraField = { ...validInput, constructor: "not allowed" };

    expect(getTemplate("event-record")?.validate(missingTitle)).toMatchObject({
      ok: false,
      issues: [{ field: "title", code: "required" }],
    });
    expect(getTemplate("event-record")?.validate(extraField)).toMatchObject({
      ok: false,
      issues: [{ field: "constructor", code: "unknown-field" }],
    });
  });

  it("does not accept required values inherited from a prototype", () => {
    const inherited = Object.assign(Object.create(validInput), {
      description: "",
      participants: [],
    });

    expect(getTemplate("event-record")?.validate(inherited)).toMatchObject({
      ok: false,
      issues: expect.arrayContaining([
        { field: "title", code: "required" },
        { field: "date", code: "required" },
        { field: "location", code: "required" },
      ]),
    });
  });

  it("rejects non-record input with a stable issue", () => {
    expect(getTemplate("event-record")?.validate(null)).toEqual({
      ok: false,
      issues: [{ field: "$", code: "invalid-type" }],
    });
  });
});

describe("event-record field normalization", () => {
  const template = getTemplate("event-record");

  it.each([
    ["title", "  Evento  ", "set", "Evento"],
    ["location", "  Sala  ", "set", "Sala"],
    ["description", "  Nota  ", "set", "Nota"],
    ["description", "  ", "set", ""],
    ["date", "2024-02-29", "set", "2024-02-29"],
    ["participants", "  Persona A  ", "item", "Persona A"],
  ] as const)("normalizes field value %#", (field, value, mode, expected) => {
    expect(template.normalizeFieldValue(field, value, mode)).toEqual({
      ok: true,
      value: expected,
    });
  });

  it("normalizes a complete participant list without aliasing it", () => {
    const input = ["  Persona A  ", "Persona A", "Persona B"];
    const result = template.normalizeFieldValue("participants", input, "set");

    expect(result).toEqual({
      ok: true,
      value: ["Persona A", "Persona A", "Persona B"],
    });
    expect(input).toEqual(["  Persona A  ", "Persona A", "Persona B"]);
    if (result.ok) expect(result.value).not.toBe(input);
  });

  it.each([
    ["unknown", "value", "set", { field: "unknown", code: "unknown-field" }],
    ["title", " ", "set", { field: "title", code: "required" }],
    ["title", "value", "item", { field: "title", code: "invalid-type" }],
    ["date", "2026-02-29", "set", { field: "date", code: "invalid-date" }],
    ["date", 0, "set", { field: "date", code: "invalid-date" }],
    ["participants", ["A"], "item", { field: "participants", code: "invalid-type" }],
    ["participants", " ", "item", { field: "participants", code: "required" }],
    ["participants", ["A", 2], "set", { field: "participants", code: "invalid-type" }],
  ] as const)("rejects invalid normalization %#", (field, value, mode, issue) => {
    expect(template.normalizeFieldValue(field, value, mode)).toEqual({
      ok: false,
      issues: [issue],
    });
  });
});

describe("event-record Markdown compiler", () => {
  function validate(input: Record<string, unknown>) {
    const template = getTemplate("event-record");
    const result = template.validate(input);
    if (!result.ok) throw new Error("Expected valid fixture");
    return { template, state: result.value };
  }

  it("compiles the exact required-only document", () => {
    const { template, state } = validate({
      title: "Incontro mensile",
      date: "2026-07-23",
      location: "Sala verde",
      description: "",
      participants: [],
    });

    expect(template.compile(state)).toBe(
      "# Incontro mensile\n\n" +
        "| Data | Luogo |\n" +
        "| --- | --- |\n" +
        "| 2026-07-23 | Sala verde |\n",
    );
  });

  it("rejects state that did not cross the validation boundary", () => {
    const template = getTemplate("event-record");

    expect(() => template.compile(template.createInitialState() as never)).toThrow(
      "validated event-record state",
    );
  });

  it("compiles optional sections in fixed order and preserves participants", () => {
    const { template, state } = validate({
      title: "Incontro mensile",
      date: "2026-07-23",
      location: "Sala verde",
      description: "Aggiornamento del gruppo.",
      participants: ["Partecipante A", "Partecipante A", "Partecipante B"],
    });

    expect(template.compile(state)).toBe(
      "# Incontro mensile\n\n" +
        "| Data | Luogo |\n" +
        "| --- | --- |\n" +
        "| 2026-07-23 | Sala verde |\n\n" +
        "## Descrizione\n\n" +
        "Aggiornamento del gruppo&#46;\n\n" +
        "## Partecipanti\n\n" +
        "- Partecipante A\n" +
        "- Partecipante A\n" +
        "- Partecipante B\n",
    );
  });

  it("is byte-stable and emits canonical whitespace", () => {
    const first = validate({
      title: "Evento",
      date: "2024-02-29",
      location: "Sede",
      participants: [],
    });
    const second = validate({
      location: "Sede",
      participants: [],
      date: "2024-02-29",
      title: "Evento",
    });

    const firstMarkdown = first.template.compile(first.state);
    expect(second.template.compile(second.state)).toBe(firstMarkdown);
    expect(first.template.compile(first.state)).toBe(firstMarkdown);
    expect(firstMarkdown).not.toContain("\r");
    expect(firstMarkdown.split("\n").every((line) => !line.endsWith(" "))).toBe(true);
    expect(firstMarkdown.endsWith("\n")).toBe(true);
    expect(firstMarkdown.endsWith("\n\n")).toBe(false);
  });

  it("renders hostile values only as text in every dynamic context", () => {
    const hostile =
      "Riga\r\n## intrusa | [link](https://evil.example) mailto:test@example.com $x$ <script>\\*";
    const { template, state } = validate({
      title: hostile,
      date: "2026-07-23",
      location: hostile,
      description: hostile,
      participants: [hostile, "- altra voce"],
    });

    const markdown = template.compile(state);
    const html = renderMarkdown(markdown);

    expect(markdown).not.toContain("\r");
    expect(markdown).not.toContain("\n## intrusa");
    expect(markdown).not.toContain("<script>");
    expect(html.match(/<h2>/g)).toHaveLength(2);
    expect(html).not.toContain("<h2>intrusa");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<a ");
    expect(html).not.toContain("katex");
    expect(html.match(/<li>/g)).toHaveLength(2);
    expect(html).toContain("https://evil.example");
    expect(html).toContain("&lt;script&gt;");
  });
});
