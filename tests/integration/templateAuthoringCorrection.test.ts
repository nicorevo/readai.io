// ai-generated: Codex | human-reviewed: yes | date: 2026-07-27
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { loadTemplateYaml } from "../../src/lib/template-runtime/templateLoader";

const fixtureRoot = join(
  process.cwd(),
  "prompts/template-authoring/v1/examples/correction-evidence",
);

describe("template authoring correction evidence", () => {
  it("moves from the documented sanitized error to a minimally corrected candidate", () => {
    const invalidPath = join(fixtureRoot, "invalid-template.yaml");
    const invalid = readFileSync(invalidPath, "utf8");
    const corrected = readFileSync(join(fixtureRoot, "corrected-template.yaml"), "utf8");
    const expectedDiagnostic = readFileSync(
      join(fixtureRoot, "sanitized-diagnostics.txt"),
      "utf8",
    );

    expect(loadTemplateYaml(invalid)).toEqual({
      ok: false,
      stage: "structure",
      issues: [{ code: "schema-minimum", path: "/template/version" }],
    });
    expect(corrected).toBe(invalid.replace("  version: 0", "  version: 1"));
    expect(loadTemplateYaml(corrected)).toMatchObject({ ok: true });

    const cli = spawnSync(process.execPath, [
      join(process.cwd(), "scripts/generated/template-validation-cli.mjs"),
      invalidPath,
    ], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    expect(cli.status).toBe(4);
    expect(cli.stderr).toBe(expectedDiagnostic);
    expect(cli.stderr).not.toContain("Titolo sintetico");
  });
});
