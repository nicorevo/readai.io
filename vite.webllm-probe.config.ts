// ai-generated: Codex | human-reviewed: yes | date: 2026-08-03
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type UserConfig } from "vite";
import { validatedTemplatePlugin } from "./build/validatedTemplatePlugin";

export function createWebLlmProbeConfig(projectRoot: string): UserConfig {
  return {
    root: projectRoot,
    plugins: [validatedTemplatePlugin()],
    build: {
      emptyOutDir: false,
      lib: {
        entry: resolve(projectRoot, "tests/e2e/fixtures/webllm-probe.ts"),
        formats: ["es"],
        fileName: () => "model-load-probe.js",
      },
      target: "esnext",
    },
  };
}

const projectRoot = dirname(fileURLToPath(import.meta.url));

export default defineConfig(createWebLlmProbeConfig(projectRoot));
