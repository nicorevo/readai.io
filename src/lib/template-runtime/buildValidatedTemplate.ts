// ai-generated: Codex | human-reviewed: yes | date: 2026-08-02
import type { ValidatedTemplateStructure } from "./templateSchemaBoundary";

const INVALID_PAYLOAD_MESSAGE = "Invalid build-validated template payload";

export function materializeBuildValidatedTemplate(payload: unknown): ValidatedTemplateStructure {
  try {
    if (!isRecord(payload)) throw invalidPayload();
    return materialize(payload, new WeakSet()) as unknown as ValidatedTemplateStructure;
  } catch {
    throw invalidPayload();
  }
}

function materialize(value: unknown, ancestors: WeakSet<object>): unknown {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw invalidPayload();
    return value;
  }
  if (typeof value !== "object") throw invalidPayload();
  if (ancestors.has(value)) throw invalidPayload();

  ancestors.add(value);
  try {
    if (Array.isArray(value)) {
      return Object.freeze(value.map((item) => materialize(item, ancestors)));
    }
    if (!isRecord(value)) throw invalidPayload();

    const result = Object.create(null) as Record<string, unknown>;
    for (const [key, item] of Object.entries(value)) {
      Object.defineProperty(result, key, {
        value: materialize(item, ancestors),
        enumerable: true,
        writable: false,
        configurable: false,
      });
    }
    return Object.freeze(result);
  } finally {
    ancestors.delete(value);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);
  return prototype === null || prototype === Object.prototype;
}

function invalidPayload(): Error {
  return new Error(INVALID_PAYLOAD_MESSAGE);
}
