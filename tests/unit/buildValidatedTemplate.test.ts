// ai-generated: Codex | human-reviewed: yes | date: 2026-08-02
import { describe, expect, it } from "vitest";
import { materializeBuildValidatedTemplate } from "../../src/lib/template-runtime/buildValidatedTemplate";

const INVALID_PAYLOAD_MESSAGE = "Invalid build-validated template payload";

describe("build-validated template materializer", () => {
  it("copies nested JSON data into deeply frozen null-prototype records", () => {
    const source = {
      schemaVersion: 1,
      nested: { enabled: true, count: 2, empty: null },
      values: ["one", { label: "two" }],
    };

    const result = materializeBuildValidatedTemplate(source) as unknown as {
      nested: Record<string, unknown>;
      values: readonly unknown[];
    };

    expect(result).toEqual(source);
    expect(result).not.toBe(source);
    expect(Object.getPrototypeOf(result)).toBeNull();
    expect(Object.getPrototypeOf(result.nested)).toBeNull();
    expect(Object.getPrototypeOf(result.values[1])).toBeNull();
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.nested)).toBe(true);
    expect(Object.isFrozen(result.values)).toBe(true);
    expect(Object.isFrozen(result.values[1])).toBe(true);
  });

  it("preserves prototype-like keys as inert own data", () => {
    const source = JSON.parse('{"schemaVersion":1,"__proto__":{"safe":true},"constructor":"value"}');

    const result = materializeBuildValidatedTemplate(source) as unknown as Record<string, unknown>;

    expect(Object.getPrototypeOf(result)).toBeNull();
    expect(Object.hasOwn(result, "__proto__")).toBe(true);
    expect(Object.hasOwn(result, "constructor")).toBe(true);
    expect((result.__proto__ as Record<string, unknown>).safe).toBe(true);
    expect(({} as Record<string, unknown>).safe).toBeUndefined();
  });

  it.each([
    undefined,
    null,
    "root",
    1,
    true,
    { schemaVersion: Number.NaN },
    { schemaVersion: Number.POSITIVE_INFINITY },
    { schemaVersion: 1, value: undefined },
    { schemaVersion: 1, value: () => "PRIVATE-CANARY" },
    { schemaVersion: 1, value: Symbol("PRIVATE-CANARY") },
    { schemaVersion: 1, value: BigInt(1) },
    { schemaVersion: 1, value: new Date("2026-08-02T00:00:00Z") },
  ])("rejects unsupported generated payload %# without exposing values", (source) => {
    let message = "";
    try {
      materializeBuildValidatedTemplate(source);
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }

    expect(message).toBe(INVALID_PAYLOAD_MESSAGE);
    expect(message).not.toContain("PRIVATE-CANARY");
  });

  it("rejects cyclic records with the same generic failure", () => {
    const source: Record<string, unknown> = { schemaVersion: 1 };
    source.self = source;

    expect(() => materializeBuildValidatedTemplate(source))
      .toThrow(INVALID_PAYLOAD_MESSAGE);
  });

  it("does not expose errors thrown by hostile record inspection", () => {
    const source = { schemaVersion: 1 } as Record<string, unknown>;
    Object.defineProperty(source, "private", {
      enumerable: true,
      get() {
        throw new Error("PRIVATE-CANARY");
      },
    });

    expect(() => materializeBuildValidatedTemplate(source))
      .toThrow(INVALID_PAYLOAD_MESSAGE);
    try {
      materializeBuildValidatedTemplate(source);
    } catch (error) {
      expect(error instanceof Error ? error.message : String(error))
        .not.toContain("PRIVATE-CANARY");
    }
  });
});
