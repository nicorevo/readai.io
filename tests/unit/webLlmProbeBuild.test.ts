// ai-generated: Codex | human-reviewed: yes | date: 2026-08-03
import { describe, expect, it } from "vitest";
import { createWebLlmProbeConfig } from "../../vite.webllm-probe.config";

describe("WebLLM probe build", () => {
  it("compiles validated YAML imports while producing the standalone probe", () => {
    const config = createWebLlmProbeConfig("/project");
    const plugins = Array.isArray(config.plugins) ? config.plugins : [];

    expect(plugins).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: "validated-template-build-compiler" }),
    ]));
    expect(config.build).toMatchObject({
      emptyOutDir: false,
      target: "esnext",
      lib: {
        entry: "/project/tests/e2e/fixtures/webllm-probe.ts",
        formats: ["es"],
      },
    });
  });
});
