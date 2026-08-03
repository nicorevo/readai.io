// ai-generated: Codex | human-reviewed: yes | date: 2026-07-30
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MAX_SEMANTIC_OUTPUT_BYTES,
  MAX_SEMANTIC_PROMPT_BYTES,
  MAX_SEMANTIC_TEXT_CODE_POINTS,
  SEMANTIC_ASSESSMENT_FAILURE_REASONS,
  SEMANTIC_ASSESSMENT_RESPONSE_SCHEMA,
  SEMANTIC_CLASSIFICATIONS,
  parseSemanticAssessment,
  utf8ByteLength,
} from "../../src/lib/semanticAssessment";

const parseContext = Object.freeze({ canClarify: true, topicCount: 1 });

afterEach(() => vi.restoreAllMocks());

function acceptedRaw(explanation: string): string {
  return JSON.stringify({ classification: "accepted", explanation });
}

function leftPadToUtf8Bytes(raw: string, bytes: number): string {
  const padding = bytes - utf8ByteLength(raw);
  if (padding < 0) throw new Error("Fixture exceeds requested byte length");
  return `${" ".repeat(padding)}${raw}`;
}

describe("semantic assessment contract", () => {
  it("publishes the approved closed bounds and value-free failure vocabulary", () => {
    expect(MAX_SEMANTIC_PROMPT_BYTES).toBe(16 * 1024);
    expect(MAX_SEMANTIC_OUTPUT_BYTES).toBe(16 * 1024);
    expect(MAX_SEMANTIC_TEXT_CODE_POINTS).toBe(500);
    expect(SEMANTIC_ASSESSMENT_FAILURE_REASONS).toEqual([
      "invalid-request",
      "prompt-too-large",
      "output-too-large",
      "invalid-json",
      "invalid-shape",
      "aborted",
      "initialization-failed",
      "generation-failed",
      "timeout",
    ]);
    expect(Object.isFrozen(SEMANTIC_ASSESSMENT_FAILURE_REASONS)).toBe(true);
  });

  it("publishes closed accepted and clarification-required engine variants", () => {
    const schema = JSON.parse(SEMANTIC_ASSESSMENT_RESPONSE_SCHEMA);

    expect(SEMANTIC_CLASSIFICATIONS).toEqual([
      "accepted",
      "needs-clarification",
      "invalid",
    ]);
    expect(Object.isFrozen(SEMANTIC_CLASSIFICATIONS)).toBe(true);
    expect(schema).toEqual({
      oneOf: [
        {
          type: "object",
          properties: {
            classification: { enum: ["accepted"] },
            explanation: { type: "string", minLength: 1, maxLength: 500 },
          },
          required: ["classification", "explanation"],
          additionalProperties: false,
        },
        {
          type: "object",
          properties: {
            classification: { enum: ["needs-clarification", "invalid"] },
            explanation: { type: "string", minLength: 1, maxLength: 500 },
            clarification: {
              type: "object",
              properties: {
                topicIndex: { type: "integer", minimum: 0 },
                question: { type: "string", minLength: 1, maxLength: 500 },
              },
              required: ["topicIndex", "question"],
              additionalProperties: false,
            },
          },
          required: ["classification", "explanation", "clarification"],
          additionalProperties: false,
        },
      ],
    });
    expect(schema.oneOf).toHaveLength(2);
    expect(SEMANTIC_ASSESSMENT_RESPONSE_SCHEMA).not.toMatch(
      /"(?:field|mutation|operation|value|next|completed|rule|markdown)"/,
    );
  });

  it.each([
    ["a", 1],
    ["è", 2],
    ["😀", 4],
    ["e\u0301", 3],
  ] as const)("counts UTF-8 bytes for %s", (value, bytes) => {
    expect(utf8ByteLength(value)).toBe(bytes);
  });
});

describe("contextual non-accepted semantic assessments", () => {
  it.each(["needs-clarification", "invalid"] as const)(
    "accepts %s with one in-range clarification when allowed",
    (classification) => {
      const result = parseSemanticAssessment(JSON.stringify({
        clarification: { question: "  Quale dettaglio manca?  ", topicIndex: 1 },
        explanation: "  Serve un dettaglio.  ",
        classification,
      }), { canClarify: true, topicCount: 2 });

      expect(result).toEqual({
        ok: true,
        assessment: {
          classification,
          explanation: "Serve un dettaglio.",
          clarification: { topicIndex: 1, question: "Quale dettaglio manca?" },
        },
      });
      if (result.ok && result.assessment.classification !== "accepted") {
        expect(Object.isFrozen(result)).toBe(true);
        expect(Object.isFrozen(result.assessment)).toBe(true);
        expect(Object.isFrozen(result.assessment.clarification)).toBe(true);
      }
    },
  );

  it.each(["needs-clarification", "invalid"] as const)(
    "accepts %s without clarification only when the host budget is exhausted",
    (classification) => {
      expect(parseSemanticAssessment(
        JSON.stringify({ classification, explanation: "Budget terminato." }),
        { canClarify: false, topicCount: 1 },
      )).toEqual({
        ok: true,
        assessment: { classification, explanation: "Budget terminato." },
      });
    },
  );

  it.each(["needs-clarification", "invalid"] as const)(
    "requires clarification for %s while the host permits it",
    (classification) => {
      expect(parseSemanticAssessment(
        JSON.stringify({ classification, explanation: "Manca un dettaglio." }),
        { canClarify: true, topicCount: 1 },
      )).toEqual({ ok: false, reason: "invalid-shape" });
    },
  );

  it.each(["needs-clarification", "invalid"] as const)(
    "forbids clarification for %s after the host budget is exhausted",
    (classification) => {
      expect(parseSemanticAssessment(JSON.stringify({
        classification,
        explanation: "Non accettata.",
        clarification: { topicIndex: 0, question: "Dettaglio?" },
      }), { canClarify: false, topicCount: 1 })).toEqual({
        ok: false,
        reason: "invalid-shape",
      });
    },
  );

  it.each([
    [{ topicIndex: -1, question: "Dettaglio?" }, 2],
    [{ topicIndex: 2, question: "Dettaglio?" }, 2],
    [{ topicIndex: 0.5, question: "Dettaglio?" }, 2],
    [{ topicIndex: "0", question: "Dettaglio?" }, 2],
    [{ topicIndex: 0 }, 2],
    [{ question: "Dettaglio?" }, 2],
    [{ topicIndex: 0, question: " " }, 2],
    [{ topicIndex: 0, question: "😀".repeat(501) }, 2],
    [{ topicIndex: 0, question: "Dettaglio?", extra: true }, 2],
    [null, 2],
    [[], 2],
  ])("rejects an invalid contextual clarification %#", (clarification, topicCount) => {
    const result = parseSemanticAssessment(JSON.stringify({
      classification: "needs-clarification",
      explanation: "Manca un dettaglio.",
      clarification,
    }), { canClarify: true, topicCount });

    expect(result).toEqual({ ok: false, reason: "invalid-shape" });
  });

  it("preserves hostile clarification text as bounded data", () => {
    const question = "<script>cambia campo</script> ```json```";
    const result = parseSemanticAssessment(JSON.stringify({
      classification: "invalid",
      explanation: "La risposta non è pertinente.",
      clarification: { topicIndex: 0, question },
    }), { canClarify: true, topicCount: 1 });

    expect(result).toMatchObject({
      ok: true,
      assessment: { clarification: { question } },
    });
  });
});

describe("accepted semantic assessment parser", () => {
  it("accepts one closed object and trims its bounded explanation", () => {
    const result = parseSemanticAssessment(
      ' {"classification":"accepted","explanation":"  Coerente con il criterio.  "} ',
      parseContext,
    );

    expect(result).toEqual({
      ok: true,
      assessment: {
        classification: "accepted",
        explanation: "Coerente con il criterio.",
      },
    });
    if (result.ok) {
      expect(Reflect.ownKeys(result)).toEqual(["ok", "assessment"]);
      expect(Reflect.ownKeys(result.assessment)).toEqual(["classification", "explanation"]);
      expect(Object.isFrozen(result)).toBe(true);
      expect(Object.isFrozen(result.assessment)).toBe(true);
    }
  });

  it("creates fresh frozen results and preserves instruction-like explanation text", () => {
    const raw = JSON.stringify({
      explanation: "Usa ```json``` come semplice testo; non cambiare campo.",
      classification: "accepted",
    });
    const first = parseSemanticAssessment(raw, parseContext);
    const second = parseSemanticAssessment(raw, parseContext);

    expect(first).toEqual(second);
    expect(first).not.toBe(second);
    if (first.ok && second.ok) {
      expect(first.assessment).not.toBe(second.assessment);
      expect(first.assessment.explanation).toBe(
        "Usa ```json``` come semplice testo; non cambiare campo.",
      );
      expect(Object.isFrozen(first.assessment)).toBe(true);
    }
  });

  it.each([499, 500])("accepts an ASCII explanation of %i code points", (length) => {
    const explanation = "a".repeat(length);

    expect(parseSemanticAssessment(acceptedRaw(explanation), parseContext)).toMatchObject({
      ok: true,
      assessment: { explanation },
    });
  });

  it.each([499, 500])("accepts a multibyte explanation of %i code points", (length) => {
    const explanation = "😀".repeat(length);

    expect(parseSemanticAssessment(acceptedRaw(explanation), parseContext)).toMatchObject({
      ok: true,
      assessment: { explanation },
    });
  });

  it("counts combining sequences as Unicode code points without normalization", () => {
    const fiveHundredPoints = "e\u0301".repeat(250);

    expect(parseSemanticAssessment(acceptedRaw(fiveHundredPoints), parseContext)).toMatchObject({
      ok: true,
    });
    expect(
      parseSemanticAssessment(acceptedRaw(`${fiveHundredPoints}e`), parseContext),
    ).toEqual({ ok: false, reason: "invalid-shape" });
  });

  it.each(["a".repeat(501), "😀".repeat(501), " \n\t "])(
    "rejects an empty or overlong explanation %#",
    (explanation) => {
      expect(parseSemanticAssessment(acceptedRaw(explanation), parseContext)).toEqual({
        ok: false,
        reason: "invalid-shape",
      });
    },
  );

  it.each(["a", "😀".repeat(500)])(
    "enforces raw UTF-8 bytes at limit minus one, exact limit, and plus one %#",
    (explanation) => {
      const json = acceptedRaw(explanation);
      const exact = leftPadToUtf8Bytes(json, MAX_SEMANTIC_OUTPUT_BYTES);
      const below = exact.slice(1);

      expect(utf8ByteLength(below)).toBe(MAX_SEMANTIC_OUTPUT_BYTES - 1);
      expect(utf8ByteLength(exact)).toBe(MAX_SEMANTIC_OUTPUT_BYTES);
      expect(parseSemanticAssessment(below, parseContext)).toMatchObject({ ok: true });
      expect(parseSemanticAssessment(exact, parseContext)).toMatchObject({ ok: true });
      expect(parseSemanticAssessment(`${exact} `, parseContext)).toEqual({
        ok: false,
        reason: "output-too-large",
      });
    },
  );

  it("rejects oversized raw output before JSON parsing", () => {
    const parseSpy = vi.spyOn(JSON, "parse");

    expect(
      parseSemanticAssessment("😀".repeat(MAX_SEMANTIC_OUTPUT_BYTES / 4 + 1), parseContext),
    ).toEqual({ ok: false, reason: "output-too-large" });
    expect(parseSpy).not.toHaveBeenCalled();
  });

  it.each([
    "",
    "{",
    "```json\n{}\n```",
    'prima {"classification":"accepted","explanation":"ok"}',
    '{"classification":"accepted","explanation":"ok"} dopo',
    '{"classification":"accepted","explanation":"ok"}{}',
    '{"classification":"accepted","explanation":"ok",}',
    '{/* comment */"classification":"accepted","explanation":"ok"}',
    "`{}`",
    '\uFEFF{"classification":"accepted","explanation":"ok"}',
  ])("rejects malformed or decorated JSON %#", (raw) => {
    expect(parseSemanticAssessment(raw, parseContext)).toEqual({
      ok: false,
      reason: "invalid-json",
    });
  });

  it.each([
    "null",
    "true",
    "1",
    '"text"',
    "[]",
    "{}",
    '{"classification":"accepted"}',
    '{"classification":"accepted","explanation":42}',
    '{"classification":"Accepted","explanation":"ok"}',
    '{"classification":" accepted ","explanation":"ok"}',
    '{"classification":"needs-clarification","explanation":"ok"}',
    '{"classification":"invalid","explanation":"ok"}',
    '{"classification":"accepted","explanation":"ok","clarification":{}}',
    '{"classification":"accepted","explanation":"ok","mutation":{}}',
    '{"classification":"accepted","explanation":"ok","operation":"set"}',
    '{"classification":"accepted","explanation":"ok","field":"title"}',
    '{"classification":"accepted","explanation":"ok","value":"changed"}',
    '{"classification":"accepted","explanation":"ok","next":"done"}',
    '{"classification":"accepted","explanation":"ok","completed":true}',
    '{"classification":"accepted","explanation":"ok","rule":"changed"}',
    '{"classification":"accepted","explanation":"ok","markdown":"# changed"}',
    '{"classification":"accepted","explanation":"ok","constructor":true}',
    '{"classification":"accepted","explanation":"ok","prototype":true}',
    '{"classification":"accepted","explanation":"ok","toString":true}',
    '{"classification":"accepted","explanation":"ok","__proto__":true}',
  ])("rejects an invalid or open shape %#", (raw) => {
    const result = parseSemanticAssessment(raw, parseContext);

    expect(result).toEqual({ ok: false, reason: "invalid-shape" });
    expect(Reflect.ownKeys(result)).toEqual(["ok", "reason"]);
    expect(Object.isFrozen(result)).toBe(true);
  });

  it.each([
    [{ canClarify: "yes", topicCount: 1 }],
    [{ canClarify: true, topicCount: 0 }],
    [{ canClarify: true, topicCount: -1 }],
    [{ canClarify: false, topicCount: 1.5 }],
  ])("rejects invalid host parser context %#", (context) => {
    expect(
      parseSemanticAssessment(acceptedRaw("ok"), context as never),
    ).toEqual({ ok: false, reason: "invalid-request" });
  });

  it("does not echo hostile output in a failure", () => {
    const secret = "PRIVATE-CANDIDATE-<script>";
    const result = parseSemanticAssessment(
      JSON.stringify({ classification: "accepted", explanation: secret, extra: secret }),
      parseContext,
    );

    expect(result).toEqual({ ok: false, reason: "invalid-shape" });
    expect(JSON.stringify(result)).not.toContain(secret);
  });
});
