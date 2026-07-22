// ai-generated: Codex | human-reviewed: yes | date: 2026-07-22
import {
  CreateServiceWorkerMLCEngine,
  type InitProgressReport,
  type MLCEngineConfig,
} from "@mlc-ai/web-llm";

export const DEFAULT_MODEL_ID = "Llama-3.2-1B-Instruct-q4f16_1-MLC";

export type ModelLoadProgress = Pick<InitProgressReport, "progress" | "text">;
export type ModelLoadResult =
  | { ok: true }
  | { ok: false; reason: "aborted" | "initialization-failed" };

type EngineFactory = (
  modelId: string,
  config: MLCEngineConfig,
) => Promise<unknown>;

export class WebLlmService {
  private loadPromise?: Promise<ModelLoadResult>;

  constructor(
    private readonly modelId: string,
    private readonly createEngine: EngineFactory = CreateServiceWorkerMLCEngine,
  ) {}

  load(
    onProgress: (progress: ModelLoadProgress) => void,
    signal?: AbortSignal,
  ): Promise<ModelLoadResult> {
    if (signal?.aborted) {
      return Promise.resolve({ ok: false, reason: "aborted" });
    }

    if (!this.loadPromise) {
      this.loadPromise = this.createEngine(this.modelId, {
        logLevel: "ERROR",
        initProgressCallback: ({ progress, text }) => onProgress({ progress, text }),
      })
        .then(() => ({ ok: true }) as const)
        .catch(() => {
          this.loadPromise = undefined;
          return { ok: false, reason: "initialization-failed" } as const;
        });
    }

    return this.loadPromise;
  }
}
