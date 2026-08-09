// ai-generated: Codex | human-reviewed: yes | date: 2026-07-25
import { describe, expect, it } from "vitest";
import { parseTemplateYaml } from "../../src/lib/template-runtime/templateYamlParser";

describe("template YAML toolchain contract", () => {
  it("accepts one minimal YAML 1.2 document as fresh frozen JSON-compatible data", () => {
    const result = parseTemplateYaml("schemaVersion: 1\nid: event-record\n");

    expect(result).toEqual({
      ok: true,
      value: { schemaVersion: 1, id: "event-record" },
    });
    if (result.ok) {
      expect(Object.isFrozen(result.value)).toBe(true);
      expect(Object.getPrototypeOf(result.value)).toBeNull();
    }
  });

  it.each([
    ["schemaVersion: 1\nschemaVersion: 2\n", "duplicate-key"],
    ["---\nid: first\n---\nid: second\n", "multiple-documents"],
    ["%YAML 1.1\n---\nid: event-record\n", "unsupported-directive"],
    ["base: &base value\ncopy: *base\n", "unsupported-alias"],
    ["&root {id: event-record}\n", "unsupported-alias"],
    ["base: &base { id: base }\nvalue:\n  <<: *base\n", "unsupported-alias"],
    ["value: !custom payload\n", "unsupported-tag"],
    ["value: !!str payload\n", "unsupported-tag"],
    ["? [complex, key]\n: value\n", "unsupported-key"],
    ["value: .inf\n", "unsupported-scalar"],
    ["value: .nan\n", "unsupported-scalar"],
  ] as const)("rejects forbidden syntax %# with code %s", (source, code) => {
    expect(parseTemplateYaml(source)).toEqual({ ok: false, code });
  });

  it.each([
    ["a".repeat(65_537), "input-too-large"],
    ["é".repeat(32_769), "input-too-large"],
    [`value: ${"a".repeat(16_385)}\n`, "resource-limit"],
    [`value: ${"[".repeat(65)}null${"]".repeat(65)}\n`, "resource-limit"],
    [`values: [${Array.from({ length: 1_025 }, () => "x").join(",")}]\n`, "resource-limit"],
  ] as const)("bounds parser resource consumption %#", (source, code) => {
    expect(parseTemplateYaml(source)).toEqual({ ok: false, code });
  });

  it.each(["__proto__", "prototype", "constructor"])(
    "preserves the key %s as inert own data without prototype effects",
    (key) => {
      const result = parseTemplateYaml(`${key}: value\n`);

      expect(result).toMatchObject({ ok: true });
      if (result.ok) {
        expect(Object.getPrototypeOf(result.value)).toBeNull();
        expect(Object.hasOwn(result.value, key)).toBe(true);
        expect(result.value[key]).toBe("value");
      }
    },
  );

  it("returns sanitized diagnostics without source values", () => {
    const secretLikeValue = "PRIVATE-SOURCE-VALUE";
    const result = parseTemplateYaml(`id: [${secretLikeValue}\n`);

    expect(result).toMatchObject({ ok: false, code: "invalid-yaml" });
    expect(JSON.stringify(result)).not.toContain(secretLikeValue);
  });

  it("deeply freezes arrays and null-prototype nested records", () => {
    const result = parseTemplateYaml("nested:\n  values: [one, two]\n");
    expect(result).toMatchObject({ ok: true });
    if (result.ok) {
      const nested = result.value.nested as Record<string, unknown>;
      expect(Object.getPrototypeOf(nested)).toBeNull();
      expect(Object.isFrozen(nested)).toBe(true);
      expect(Object.isFrozen(nested.values)).toBe(true);
    }
  });
});
