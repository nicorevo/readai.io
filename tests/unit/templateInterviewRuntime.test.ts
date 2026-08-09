// ai-generated: Codex | human-reviewed: yes | date: 2026-07-30
import { describe, expect, it } from "vitest";
import {
  createRuntimeState,
  setRuntimeFieldValue,
} from "../../src/lib/template-runtime/declarativeFieldRuntime";
import { loadTemplateYaml } from "../../src/lib/template-runtime/templateLoader";
import {
  commitCandidateTransaction,
  compileCompletedInterview,
  skipCurrentInterviewField,
  stageCandidateTransaction,
  type CandidateTransaction,
} from "../../src/lib/templateInterviewRuntime";
import { maximalTemplateFixture } from "../fixtures/templates/schema-v1-fixtures";

const options = Object.freeze({
  sessionId: "session-1",
  baseRevision: 4,
  candidateRevision: 5,
  referenceDate: "2026-07-30",
});

function load(candidate: object) {
  const result = loadTemplateYaml(JSON.stringify(candidate));
  if (!result.ok) throw new Error(`fixture must load: ${result.stage}`);
  return result.value;
}

function singleFieldTemplate(field: object & { id: string }) {
  return load({
    ...maximalTemplateFixture,
    fields: [field],
    rules: [],
    output: {
      format: "markdown",
      blocks: [{ type: "label-value", label: "Valore", field: field.id }],
    },
  });
}

const fields = new Map(maximalTemplateFixture.fields.map((field) => [field.id, field]));

describe("deterministic candidate transaction staging", () => {
  it.each([
    [
      { ...fields.get("title")!, validation: { ...fields.get("title")!.validation, trim: false } },
      "  Evento invariato  ",
      "  Evento invariato  ",
    ],
    [fields.get("event-date")!, "domani", "2026-07-31"],
    [fields.get("category")!, "privato", "Privato"],
    [fields.get("participants")!, ["  Ada  ", "Ada"], ["Ada", "Ada"]],
    [fields.get("remote")!, "no", false],
    [fields.get("capacity")!, "0", 0],
    [fields.get("cost")!, "12,50", 12.5],
  ])("stages the schema-v1 field type %# without controller coercion", (field, candidate, expected) => {
    const template = singleFieldTemplate(field);
    const committedState = createRuntimeState();
    const originalCandidate = structuredClone(candidate);

    const result = stageCandidateTransaction(template, committedState, candidate, options);

    expect(result).toMatchObject({
      ok: true,
      transaction: {
        sessionId: "session-1",
        templateId: "event-record",
        templateVersion: 1,
        fieldId: field.id,
        baseRevision: 4,
        candidateRevision: 5,
        canonicalValue: expected,
        tentativeState: {
          values: { [field.id]: expected },
          skippedFieldIds: [],
        },
      },
    });
    expect(candidate).toEqual(originalCandidate);
    expect(committedState).toEqual({ values: {}, skippedFieldIds: [] });
    if (result.ok) {
      expect(Reflect.ownKeys(result.transaction)).toEqual([
        "sessionId",
        "templateId",
        "templateVersion",
        "fieldId",
        "baseRevision",
        "candidateRevision",
        "canonicalValue",
        "tentativeState",
      ]);
      expect(Object.isFrozen(result)).toBe(true);
      expect(Object.isFrozen(result.transaction)).toBe(true);
      expect(Object.isFrozen(result.transaction.tentativeState)).toBe(true);
      expect(Object.isFrozen(result.transaction.tentativeState.values)).toBe(true);

      const committed = commitCandidateTransaction(
        template,
        committedState,
        result.transaction,
        options,
      );
      expect(committed).toEqual({ ok: true, state: result.transaction.tentativeState });
    }
  });

  it("copies and freezes a whole string-list candidate", () => {
    const template = singleFieldTemplate(fields.get("participants")!);
    const candidate = ["  Ada  ", "Bruno"];
    const result = stageCandidateTransaction(template, createRuntimeState(), candidate, options);

    expect(result).toMatchObject({
      ok: true,
      transaction: { canonicalValue: ["Ada", "Bruno"] },
    });
    candidate[0] = "mutated";
    candidate.push("extra");
    if (result.ok) {
      expect(result.transaction.canonicalValue).toEqual(["Ada", "Bruno"]);
      expect(result.transaction.canonicalValue).not.toBe(candidate);
      expect(Object.isFrozen(result.transaction.canonicalValue)).toBe(true);
    }
  });

  it("derives the current field from YAML progression", () => {
    const title = fields.get("title")!;
    const location = {
      ...title,
      id: "location",
      question: "Luogo?",
    };
    const template = load({
      ...maximalTemplateFixture,
      fields: [title, location],
      rules: [],
      output: {
        format: "markdown",
        blocks: [
          { type: "label-value", label: "Titolo", field: "title" },
          { type: "label-value", label: "Luogo", field: "location" },
        ],
      },
    });

    const result = stageCandidateTransaction(
      template,
      createRuntimeState(),
      "Sala verde",
      options,
    );

    expect(result).toMatchObject({
      ok: true,
      transaction: {
        fieldId: "title",
        canonicalValue: "Sala verde",
        tentativeState: { values: { title: "Sala verde" } },
      },
    });
  });

  it("fails closed before assessment on field validation without echoing the candidate", () => {
    const template = singleFieldTemplate(fields.get("event-date")!);
    const candidate = "PRIVATE-CANDIDATE-not-a-date";
    const committedState = createRuntimeState();

    const result = stageCandidateTransaction(template, committedState, candidate, options);

    expect(result).toEqual({
      ok: false,
      issues: [{ field: "event-date", code: "invalid-format" }],
    });
    expect(JSON.stringify(result)).not.toContain(candidate);
    expect(committedState).toEqual({ values: {}, skippedFieldIds: [] });
    expect(Object.isFrozen(result)).toBe(true);
  });

  it("rejects an empty optional candidate that would leave the same field unresolved", () => {
    const template = singleFieldTemplate(fields.get("participants")!);

    const result = stageCandidateTransaction(template, createRuntimeState(), [], options);

    expect(result).toEqual({
      ok: false,
      issues: [{ field: "participants", code: "rule-violation" }],
    });
  });

  it("rejects a tentative cross-field violation without changing committed state", () => {
    const eventDate = fields.get("event-date")!;
    const endDate = fields.get("end-date")!;
    const template = load({
      ...maximalTemplateFixture,
      fields: [eventDate, endDate],
      rules: [{ kind: "date-order", earlierField: "event-date", laterField: "end-date" }],
      output: {
        format: "markdown",
        blocks: [
          { type: "label-value", label: "Inizio", field: "event-date" },
          { type: "label-value", label: "Fine", field: "end-date" },
        ],
      },
    });
    const first = setRuntimeFieldValue(
      template,
      createRuntimeState(),
      "event-date",
      "2026-07-30",
      { mode: "set", referenceDate: options.referenceDate },
    );
    if (!first.ok) throw new Error("event-date fixture must normalize");

    const result = stageCandidateTransaction(template, first.state, "29/07/2026", options);

    expect(result).toEqual({
      ok: false,
      issues: [{ field: "end-date", code: "rule-violation" }],
    });
    expect(first.state.values).toEqual({ "event-date": "2026-07-30" });
  });
});

describe("deterministic candidate transaction settlement", () => {
  it("commits a canonical relative date without reparsing it as external input", () => {
    const relativeOnly = {
      ...fields.get("event-date")!,
      validation: {
        ...fields.get("event-date")!.validation,
        inputFormats: ["it-relative-date"],
      },
    };
    const template = singleFieldTemplate(relativeOnly);
    const committedState = createRuntimeState();
    const staged = stageCandidateTransaction(
      template,
      committedState,
      "domani",
      options,
    );
    if (!staged.ok) throw new Error("relative date must stage");

    expect(staged.transaction.canonicalValue).toBe("2026-07-31");
    expect(commitCandidateTransaction(
      template,
      committedState,
      staged.transaction,
      options,
    )).toEqual({
      ok: true,
      state: {
        values: { "event-date": "2026-07-31" },
        skippedFieldIds: [],
      },
    });
  });

  it("rejects stale, caller-cloned, and mismatched transactions without values", () => {
    const template = singleFieldTemplate(fields.get("title")!);
    const committedState = createRuntimeState();
    const staged = stageCandidateTransaction(
      template,
      committedState,
      "PRIVATE-CANDIDATE",
      options,
    );
    if (!staged.ok) throw new Error("title must stage");

    const cloned = Object.freeze({ ...staged.transaction }) as CandidateTransaction;
    const attempts = [
      commitCandidateTransaction(template, committedState, staged.transaction, {
        ...options,
        sessionId: "different-session",
      }),
      commitCandidateTransaction(template, committedState, staged.transaction, {
        ...options,
        baseRevision: 3,
      }),
      commitCandidateTransaction(template, committedState, staged.transaction, {
        ...options,
        candidateRevision: 6,
      }),
      commitCandidateTransaction(template, committedState, cloned, options),
    ];

    for (const result of attempts) {
      expect(result).toEqual({ ok: false, code: "transaction-rejected" });
      expect(JSON.stringify(result)).not.toContain("PRIVATE-CANDIDATE");
      expect(Object.isFrozen(result)).toBe(true);
    }
    expect(committedState).toEqual({ values: {}, skippedFieldIds: [] });
  });

  it("commits against an equivalent immutable base snapshot without hidden identity authority", () => {
    const template = singleFieldTemplate(fields.get("title")!);
    const staged = stageCandidateTransaction(
      template,
      createRuntimeState(),
      "Evento",
      options,
    );
    if (!staged.ok) throw new Error("title must stage");

    const equivalentState = createRuntimeState();
    expect(commitCandidateTransaction(
      template,
      equivalentState,
      staged.transaction,
      options,
    )).toEqual({ ok: true, state: staged.transaction.tentativeState });
  });

  it("does not expose a usable or mutable transaction constructor", () => {
    const template = singleFieldTemplate(fields.get("title")!);
    const staged = stageCandidateTransaction(template, createRuntimeState(), "Evento", options);
    if (!staged.ok) throw new Error("title must stage");
    const Constructor = staged.transaction.constructor as unknown as new (
      value: CandidateTransaction,
    ) => CandidateTransaction;
    const forgedValue = {
      ...staged.transaction,
      canonicalValue: "FORGED",
      tentativeState: Object.freeze({
        values: Object.freeze({ title: "FORGED" }),
        skippedFieldIds: Object.freeze([]),
      }),
    };

    expect(() => new Constructor(forgedValue)).toThrow();
    expect(Object.isFrozen(Constructor)).toBe(true);
    expect(Object.isFrozen(Constructor.prototype)).toBe(true);
  });

  it("checks template identity, version, and current field independently", () => {
    const title = fields.get("title")!;
    const location = { ...title, id: "location", question: "Luogo?" };
    const template = load({
      ...maximalTemplateFixture,
      fields: [title, location],
      rules: [],
      output: {
        format: "markdown",
        blocks: [
          { type: "label-value", label: "Titolo", field: "title" },
          { type: "label-value", label: "Luogo", field: "location" },
        ],
      },
    });
    const base = createRuntimeState();
    const staged = stageCandidateTransaction(template, base, "Evento", options);
    if (!staged.ok) throw new Error("title must stage");
    const wrongId = load({ ...maximalTemplateFixture, template: {
      ...maximalTemplateFixture.template,
      id: "other-template",
    }, fields: [title, location], rules: [], output: {
      format: "markdown",
      blocks: [
        { type: "label-value", label: "Titolo", field: "title" },
        { type: "label-value", label: "Luogo", field: "location" },
      ],
    } });
    const wrongVersion = load({ ...maximalTemplateFixture, template: {
      ...maximalTemplateFixture.template,
      version: 2,
    }, fields: [title, location], rules: [], output: {
      format: "markdown",
      blocks: [
        { type: "label-value", label: "Titolo", field: "title" },
        { type: "label-value", label: "Luogo", field: "location" },
      ],
    } });
    const advanced = setRuntimeFieldValue(template, createRuntimeState(), "title", "Precedente", {
      mode: "set",
      referenceDate: options.referenceDate,
    });
    if (!advanced.ok) throw new Error("advanced state must normalize");

    for (const result of [
      commitCandidateTransaction(wrongId, base, staged.transaction, options),
      commitCandidateTransaction(wrongVersion, base, staged.transaction, options),
      commitCandidateTransaction(template, advanced.state, staged.transaction, options),
    ]) {
      expect(result).toEqual({ ok: false, code: "transaction-rejected" });
    }
  });

  it("skips only the current visible optional field and rejects resulting rule issues", () => {
    const optional = {
      ...fields.get("title")!,
      id: "optional-a",
      required: false,
      validation: { ...fields.get("title")!.validation, minLength: 0 },
    };
    const other = { ...optional, id: "optional-b" };
    const template = load({
      ...maximalTemplateFixture,
      fields: [optional, other],
      rules: [{ kind: "at-least-one", fields: ["optional-a", "optional-b"] }],
      output: {
        format: "markdown",
        blocks: [{ type: "label-value", label: "A", field: "optional-a" }],
      },
    });
    const first = skipCurrentInterviewField(template, createRuntimeState());
    if (!first.ok) throw new Error("first optional field must skip");

    expect(first.state.skippedFieldIds).toEqual(["optional-a"]);
    expect(skipCurrentInterviewField(template, first.state)).toEqual({
      ok: false,
      issues: [{ field: "optional-a", code: "rule-violation" }],
    });
    expect(skipCurrentInterviewField(
      singleFieldTemplate(fields.get("title")!),
      createRuntimeState(),
    )).toEqual({
      ok: false,
      issues: [{ field: "title", code: "rule-violation" }],
    });
  });

  it("compiles only completed progression with byte-stable Markdown", () => {
    const template = singleFieldTemplate(fields.get("title")!);
    const committedState = createRuntimeState();

    expect(compileCompletedInterview(template, committedState)).toEqual({
      ok: false,
      code: "incomplete-state",
    });
    const staged = stageCandidateTransaction(template, committedState, "Evento", options);
    if (!staged.ok) throw new Error("title must stage");
    const committed = commitCandidateTransaction(
      template,
      committedState,
      staged.transaction,
      options,
    );
    if (!committed.ok) throw new Error("title must commit");

    const first = compileCompletedInterview(template, committed.state);
    const second = compileCompletedInterview(template, committed.state);
    expect(first).toEqual({ ok: true, markdown: "**Valore:** Evento\n" });
    expect(second).toEqual(first);
  });
});
