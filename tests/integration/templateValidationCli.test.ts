// ai-generated: Codex | human-reviewed: yes | date: 2026-07-27
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { stringify } from "yaml";
import { minimalTemplateFixture } from "../fixtures/templates/schema-v1-fixtures";

const cliPath = join(process.cwd(), "scripts/generated/template-validation-cli.mjs");

function runCli(args: string[]) {
  return spawnSync(process.execPath, [cliPath, ...args], {
    cwd: process.cwd(),
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function writeTemplate(candidate: unknown): string {
  const directory = mkdtempSync(join(tmpdir(), "readai-template-cli-"));
  const path = join(directory, "candidate.yaml");
  writeFileSync(path, typeof candidate === "string"
    ? candidate
    : stringify(candidate, { aliasDuplicateObjects: false }));
  return path;
}

describe("template validation CLI", () => {
  it("accepts one valid file without printing template values", () => {
    const result = runCli([writeTemplate(minimalTemplateFixture)]);

    expect(result.status).toBe(0);
    expect(result.stdout).toBe("template-validation ok\n");
    expect(result.stderr).toBe("");
    expect(`${result.stdout}${result.stderr}`).not.toContain(minimalTemplateFixture.template.id);
  });

  it("accepts ChatGPT Plus provenance through the generated CLI", () => {
    const candidate = {
      ...minimalTemplateFixture,
      provenance: {
        ...minimalTemplateFixture.provenance,
        promptVersion: "1.0.3",
        provider: "chatgpt-plus",
      },
    };
    const result = runCli([writeTemplate(candidate)]);

    expect(result.status).toBe(0);
    expect(result.stdout).toBe("template-validation ok\n");
    expect(result.stderr).toBe("");
  });

  it.each([{ args: [] }, { args: ["one.yaml", "two.yaml"] }])("rejects invalid argument count", ({ args }) => {
    const result = runCli(args);

    expect(result.status).toBe(2);
    expect(result.stdout).toBe("");
    expect(result.stderr).toBe("template-validation error code=invalid-arguments\n");
  });

  it("sanitizes unreadable-file failures", () => {
    const privatePath = join(tmpdir(), "PRIVATE-MISSING-template.yaml");
    const result = runCli([privatePath]);

    expect(result.status).toBe(3);
    expect(result.stdout).toBe("");
    expect(result.stderr).toBe("template-validation error code=file-unreadable\n");
    expect(result.stderr).not.toContain(privatePath);
  });

  it("reports syntax failures without source text or stack traces", () => {
    const privateValue = "PRIVATE-SYNTAX-VALUE";
    const result = runCli([writeTemplate(`${privateValue}: [`)]);

    expect(result.status).toBe(4);
    expect(result.stderr).toBe("template-validation failure stage=syntax code=invalid-yaml path=/\n");
    expect(result.stderr).not.toContain(privateValue);
    expect(result.stderr).not.toContain("Error:");
  });

  it("reports structural failures with stable paths only", () => {
    const candidate = structuredClone(minimalTemplateFixture) as any;
    const privateValue = candidate.template.title;
    delete candidate.template.title;
    const result = runCli([writeTemplate(candidate)]);

    expect(result.status).toBe(4);
    expect(result.stderr).toBe("template-validation failure stage=structure code=schema-required path=/template/title\n");
    expect(result.stderr).not.toContain(privateValue);
  });

  it("reports deterministic related paths for referential failures", () => {
    const candidate = structuredClone(minimalTemplateFixture) as any;
    candidate.fields.push({ ...candidate.fields[0] });
    const result = runCli([writeTemplate(candidate)]);

    expect(result.status).toBe(4);
    expect(result.stderr).toBe(
      "template-validation failure stage=references code=duplicate-field-id path=/fields/1/id related=/fields/0/id\n",
    );
  });
});
