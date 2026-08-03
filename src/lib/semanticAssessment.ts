// ai-generated: Codex | human-reviewed: yes | date: 2026-07-30
import type { RuntimeValue } from "./template-runtime/declarativeFieldRuntime";
import type { SemanticFieldProjection } from "./template-runtime/validatedTemplateModel";

export const MAX_SEMANTIC_PROMPT_BYTES = 16 * 1024;
export const MAX_SEMANTIC_OUTPUT_BYTES = 16 * 1024;
export const MAX_SEMANTIC_TEXT_CODE_POINTS = 500;

export const SEMANTIC_CLASSIFICATIONS = Object.freeze([
  "accepted",
  "needs-clarification",
  "invalid",
] as const);
export type SemanticClassification = typeof SEMANTIC_CLASSIFICATIONS[number];
type NonAcceptedSemanticClassification = Exclude<SemanticClassification, "accepted">;

export const SEMANTIC_ASSESSMENT_RESPONSE_SCHEMA = JSON.stringify({
  oneOf: [
    {
      type: "object",
      properties: {
        classification: { enum: [SEMANTIC_CLASSIFICATIONS[0]] },
        explanation: {
          type: "string",
          minLength: 1,
          maxLength: MAX_SEMANTIC_TEXT_CODE_POINTS,
        },
      },
      required: ["classification", "explanation"],
      additionalProperties: false,
    },
    {
      type: "object",
      properties: {
        classification: { enum: [SEMANTIC_CLASSIFICATIONS[1], SEMANTIC_CLASSIFICATIONS[2]] },
        explanation: {
          type: "string",
          minLength: 1,
          maxLength: MAX_SEMANTIC_TEXT_CODE_POINTS,
        },
        clarification: {
          type: "object",
          properties: {
            topicIndex: { type: "integer", minimum: 0 },
            question: {
              type: "string",
              minLength: 1,
              maxLength: MAX_SEMANTIC_TEXT_CODE_POINTS,
            },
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

export const SEMANTIC_ASSESSMENT_NO_CLARIFICATION_RESPONSE_SCHEMA = JSON.stringify({
  type: "object",
  properties: {
    classification: { enum: SEMANTIC_CLASSIFICATIONS },
    explanation: {
      type: "string",
      minLength: 1,
      maxLength: MAX_SEMANTIC_TEXT_CODE_POINTS,
    },
  },
  required: ["classification", "explanation"],
  additionalProperties: false,
});

export const SEMANTIC_ASSESSMENT_FAILURE_REASONS = Object.freeze([
  "invalid-request",
  "prompt-too-large",
  "output-too-large",
  "invalid-json",
  "invalid-shape",
  "aborted",
  "initialization-failed",
  "generation-failed",
  "timeout",
] as const);

export type SemanticAssessmentFailureReason =
  typeof SEMANTIC_ASSESSMENT_FAILURE_REASONS[number];
export type SemanticParserFailureReason = Extract<
  SemanticAssessmentFailureReason,
  "invalid-request" | "output-too-large" | "invalid-json" | "invalid-shape"
>;
export type SemanticClarification = Readonly<{
  topicIndex: number;
  question: string;
}>;
export type SemanticAssessment =
  | Readonly<{ classification: "accepted"; explanation: string }>
  | Readonly<{
      classification: "needs-clarification" | "invalid";
      explanation: string;
      clarification?: SemanticClarification;
    }>;
export type SemanticAssessmentBudget = Readonly<{
  used: number;
  max: number;
  canClarify: boolean;
}>;
export type SemanticAssessmentRequest = Readonly<{
  projection: SemanticFieldProjection;
  candidate: RuntimeValue;
  budget: SemanticAssessmentBudget;
}>;
export type SemanticAssessmentParseContext = Readonly<{
  canClarify: boolean;
  topicCount: number;
}>;
export type ParseSemanticAssessmentResult =
  | Readonly<{ ok: true; assessment: SemanticAssessment }>
  | Readonly<{ ok: false; reason: SemanticParserFailureReason }>;
export type SemanticAssessmentResult =
  | Readonly<{ ok: true; assessment: SemanticAssessment }>
  | Readonly<{ ok: false; reason: SemanticAssessmentFailureReason }>;
export type SemanticAssessmentPort = Readonly<{
  assess(
    request: SemanticAssessmentRequest,
    signal?: AbortSignal,
  ): Promise<SemanticAssessmentResult>;
}>;

const UTF8_ENCODER = new TextEncoder();

export function utf8ByteLength(value: string): number {
  return UTF8_ENCODER.encode(value).byteLength;
}

export function parseSemanticAssessment(
  raw: string,
  context: SemanticAssessmentParseContext,
): ParseSemanticAssessmentResult {
  if (typeof raw !== "string" || !validContext(context)) return failure("invalid-request");
  if (
    raw.length > MAX_SEMANTIC_OUTPUT_BYTES ||
    utf8ByteLength(raw) > MAX_SEMANTIC_OUTPUT_BYTES
  ) {
    return failure("output-too-large");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return failure("invalid-json");
  }
  if (!isRecord(parsed)) return failure("invalid-shape");
  if (parsed.classification === SEMANTIC_CLASSIFICATIONS[0]) return parseAccepted(parsed);
  if (!isNonAcceptedClassification(parsed.classification)) return failure("invalid-shape");
  return parseNonAccepted(parsed, parsed.classification, context);
}

function parseAccepted(record: Record<string, unknown>): ParseSemanticAssessmentResult {
  if (!hasExactKeys(record, ["classification", "explanation"])) {
    return failure("invalid-shape");
  }
  const explanation = boundedText(record.explanation);
  return explanation === undefined
    ? failure("invalid-shape")
    : success({ classification: "accepted", explanation });
}

function parseNonAccepted(
  record: Record<string, unknown>,
  classification: NonAcceptedSemanticClassification,
  context: SemanticAssessmentParseContext,
): ParseSemanticAssessmentResult {
  const keys = context.canClarify
    ? ["classification", "explanation", "clarification"]
    : ["classification", "explanation"];
  if (!hasExactKeys(record, keys)) return failure("invalid-shape");
  const explanation = boundedText(record.explanation);
  if (explanation === undefined) return failure("invalid-shape");
  if (!context.canClarify) return success({ classification, explanation });

  const clarification = parseClarification(record.clarification, context.topicCount);
  return clarification === undefined
    ? failure("invalid-shape")
    : success({ classification, explanation, clarification });
}

function parseClarification(
  value: unknown,
  topicCount: number,
): SemanticClarification | undefined {
  if (!isRecord(value) || !hasExactKeys(value, ["topicIndex", "question"])) {
    return undefined;
  }
  const topicIndex = value.topicIndex;
  if (
    !Number.isInteger(topicIndex) ||
    (topicIndex as number) < 0 ||
    (topicIndex as number) >= topicCount
  ) {
    return undefined;
  }
  const question = boundedText(value.question);
  return question === undefined
    ? undefined
    : Object.freeze({ topicIndex: topicIndex as number, question });
}

function validContext(value: unknown): value is SemanticAssessmentParseContext {
  return isRecord(value) &&
    hasExactKeys(value, ["canClarify", "topicCount"]) &&
    typeof value.canClarify === "boolean" &&
    Number.isInteger(value.topicCount) &&
    (value.topicCount as number) > 0;
}

function boundedText(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  if (!text) return undefined;
  let codePoints = 0;
  for (const _point of text) codePoints += 1;
  return codePoints <= MAX_SEMANTIC_TEXT_CODE_POINTS ? text : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonAcceptedClassification(value: unknown): value is NonAcceptedSemanticClassification {
  return value === SEMANTIC_CLASSIFICATIONS[1] || value === SEMANTIC_CLASSIFICATIONS[2];
}

function hasExactKeys(record: Record<string, unknown>, allowed: readonly string[]): boolean {
  const keys = Reflect.ownKeys(record);
  return keys.length === allowed.length &&
    allowed.every((key) => Object.prototype.hasOwnProperty.call(record, key));
}

function failure(reason: SemanticParserFailureReason): ParseSemanticAssessmentResult {
  return Object.freeze({ ok: false, reason });
}

function success(assessment: SemanticAssessment): ParseSemanticAssessmentResult {
  return Object.freeze({ ok: true, assessment: Object.freeze(assessment) });
}
