// ai-generated: Codex | human-reviewed: yes | date: 2026-08-02
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { stringify } from "yaml";
import type { Rollup } from "vite";
import {
  compileValidatedTemplateModule,
  findForbiddenBrowserTemplateModules,
  validatedTemplatePlugin,
} from "../../build/validatedTemplatePlugin";
import {
  maximalTemplateFixture,
  minimalTemplateFixture,
} from "../fixtures/templates/schema-v1-fixtures";

const MATERIALIZER_IMPORT = "/src/lib/template-runtime/buildValidatedTemplate.ts";

function yamlOf(template: unknown): string {
  return stringify(template, { aliasDuplicateObjects: false });
}

describe("validated template build compiler", () => {
  it("emits byte-stable ESM containing only inert quoted data and the materializer", () => {
    const source = yamlOf(minimalTemplateFixture);

    const first = compileValidatedTemplateModule(source);
    const second = compileValidatedTemplateModule(source);

    expect(first).toBe(second);
    expect(first).toContain(`from ${JSON.stringify(MATERIALIZER_IMPORT)}`);
    expect(first).toContain("JSON.parse(");
    expect(first).toContain("materializeBuildValidatedTemplate(payload)");
    expect(first).not.toContain("loadTemplateYaml");
    expect(first).not.toContain("templateSchemaBoundary");
    expect(first).not.toMatch(/\/home\/|file:\/\/|generatedAt:\s/);
  });

  it.each([
    {
      name: "syntax",
      source: "PRIVATE-CANARY: [",
      expected: "Template compilation failed: stage=syntax code=invalid-yaml path=/",
    },
    {
      name: "structure",
      source: yamlOf((() => {
        const candidate = structuredClone(minimalTemplateFixture) as {
          template: { title?: string };
        };
        delete candidate.template.title;
        return candidate;
      })()),
      expected: "Template compilation failed: stage=structure code=schema-required path=/template/title",
    },
    {
      name: "references",
      source: yamlOf((() => {
        const candidate = structuredClone(maximalTemplateFixture);
        candidate.fields.push({ ...candidate.fields[0] });
        return candidate;
      })()),
      expected: "Template compilation failed: stage=references code=duplicate-field-id path=/fields/8/id",
    },
  ])("reports sanitized $name failures", ({ source, expected }) => {
    let message = "";

    try {
      compileValidatedTemplateModule(source);
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }

    expect(message).toBe(expected);
    expect(message).not.toContain("PRIVATE-CANARY");
    expect(message).not.toMatch(/\/home\/|file:\/\/|YAMLParseError|stack/i);
  });
});

describe("validated template Vite query plugin", () => {
  it("loads and watches only exact YAML validated-template queries", async () => {
    const plugin = validatedTemplatePlugin();
    const addWatchFile = vi.fn();
    const load = plugin.load as (this: {
      addWatchFile(id: string): void;
    }, id: string) => Promise<string | null>;
    const sourcePath = resolve("src/lib/templates/event-record.yaml");

    const generated = await load.call(
      { addWatchFile },
      `${sourcePath}?validated-template`,
    );

    expect(generated).toContain("materializeBuildValidatedTemplate(payload)");
    expect(addWatchFile).toHaveBeenCalledOnce();
    expect(addWatchFile).toHaveBeenCalledWith(sourcePath);
    await expect(load.call({ addWatchFile }, `${sourcePath}?raw`)).resolves.toBeNull();
    await expect(load.call({ addWatchFile }, `${sourcePath}.txt?validated-template`))
      .resolves.toBeNull();
  });

  it("sanitizes unreadable source failures", async () => {
    const plugin = validatedTemplatePlugin();
    const load = plugin.load as (this: {
      addWatchFile(id: string): void;
    }, id: string) => Promise<string | null>;
    let message = "";

    try {
      await load.call(
        { addWatchFile: vi.fn() },
        "/private/PRIVATE-CANARY/missing.yaml?validated-template",
      );
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }

    expect(message).toBe(
      "Template compilation failed: stage=read code=file-unreadable path=/",
    );
    expect(message).not.toContain("PRIVATE-CANARY");
    expect(message).not.toContain("/private/");
  });

  it("reports forbidden browser modules by stable label without source paths", () => {
    const violations = findForbiddenBrowserTemplateModules([
      "/private/project/node_modules/yaml/browser/index.js",
      "/private/project/src/lib/template-runtime/templateSchemaBoundary.ts",
      "/private/project/src/main.ts",
    ]);

    expect(violations).toEqual(["yaml-package", "template-schema-boundary"]);
    expect(JSON.stringify(violations)).not.toContain("/private/project");
  });

  it("fails the production bundle from the owning plugin with sanitized labels", () => {
    const plugin = validatedTemplatePlugin();
    const generateBundle = plugin.generateBundle as (this: {
      error(message: string): never;
    }, options: unknown, bundle: Rollup.OutputBundle, isWrite: boolean) => void;
    const bundle = {
      "main.js": {
        type: "chunk",
        modules: {
          "/private/project/src/lib/template-runtime/templateYamlParser.ts": {},
        },
      },
    } as unknown as Rollup.OutputBundle;

    expect(() => generateBundle.call(
      { error: (message) => { throw new Error(message); } },
      {},
      bundle,
      false,
    )).toThrow("Browser bundle contains forbidden template modules: template-yaml-parser");
  });
});
