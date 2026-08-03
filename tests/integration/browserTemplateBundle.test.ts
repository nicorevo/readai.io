// ai-generated: Codex | human-reviewed: yes | date: 2026-08-02
import { beforeAll, describe, expect, it } from "vitest";
import { build, type Rollup } from "vite";
import { gzipSync } from "node:zlib";
import { findForbiddenBrowserTemplateModules } from "../../build/validatedTemplatePlugin";

const TEMPLATE_GZIP_BUDGET = 22_290;
const MAIN_GZIP_BUDGET = 143_620;
const WEBLLM_GZIP_BUDGET = 2_165_480;

let chunks: Rollup.OutputChunk[];

beforeAll(async () => {
  const result = await build({
    configFile: "vite.config.ts",
    logLevel: "silent",
    build: { write: false },
  });
  const outputs = (Array.isArray(result) ? result : [result]) as Rollup.RollupOutput[];
  chunks = outputs.flatMap(({ output }) => output.filter(
    (artifact): artifact is Rollup.OutputChunk => artifact.type === "chunk",
  ));
}, 30_000);

describe("production browser template graph", () => {
  it("contains none of the Node/build-only template toolchain", async () => {
    const moduleIds = chunks.flatMap((artifact) => Object.keys(artifact.modules));
    const violations = findForbiddenBrowserTemplateModules(moduleIds);

    expect(violations).toEqual([]);
  }, 30_000);

  it("stays within the approved template, main, and WebLLM gzip budgets", async () => {
    const chunkFor = (moduleFragment: string): Rollup.OutputChunk => {
      const chunk = chunks.find((candidate) =>
        Object.keys(candidate.modules).some((id) => id.includes(moduleFragment)));
      if (!chunk) throw new Error(`Expected production chunk: ${moduleFragment}`);
      return chunk;
    };
    const gzipSize = (moduleFragment: string): number =>
      gzipSync(chunkFor(moduleFragment).code).byteLength;

    expect(gzipSize("/src/ui/TemplateInterviewModal.ts"), "template gzip bytes")
      .toBeLessThanOrEqual(TEMPLATE_GZIP_BUDGET);
    expect(gzipSize("/src/main.ts"), "main gzip bytes")
      .toBeLessThanOrEqual(MAIN_GZIP_BUDGET);
    expect(gzipSize("/node_modules/@mlc-ai/web-llm/"), "WebLLM gzip bytes")
      .toBeLessThanOrEqual(WEBLLM_GZIP_BUDGET);

    const main = chunkFor("/src/main.ts");
    const webLlm = chunkFor("/node_modules/@mlc-ai/web-llm/");
    const service = chunkFor("/src/llm/webLlmService.ts");
    expect(main.imports).not.toContain(webLlm.fileName);
    expect(main.dynamicImports).toContain(service.fileName);
    expect(service.imports).toContain(webLlm.fileName);
  }, 30_000);
});
