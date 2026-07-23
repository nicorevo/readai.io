// ai-generated: Codex | human-reviewed: yes | date: 2026-07-23
import {
  CreateServiceWorkerMLCEngine,
  type InitProgressReport,
  type MLCEngineConfig,
} from "@mlc-ai/web-llm";

export const DEFAULT_MODEL_ID = "Llama-3.2-1B-Instruct-q4f16_1-MLC";

export type ModelLoadProgress = Pick<InitProgressReport, "progress" | "text">;
export type ModelLoadResult =
  | { ok: true }
  | { ok: false; reason: "aborted" }
  | {
      ok: false;
      phase: "initialization";
      reason: "initialization-failed";
      cause: unknown;
    };
export type SummaryResult =
  | { ok: true; summary: string }
  | Exclude<ModelLoadResult, { ok: true }>
  | {
      ok: false;
      phase: "generation";
      reason: "generation-failed";
      cause: unknown;
    };

type WebLlmEngine = {
  chat: {
    completions: {
      create(options: {
        messages: Array<{ role: "system" | "user"; content: string }>;
        temperature: number;
        max_tokens: number;
      }): Promise<unknown>;
    };
  };
};

type EngineFactory = (
  modelId: string,
  config: MLCEngineConfig,
) => Promise<unknown>;

export class WebLlmService {
  private loadPromise?: Promise<ModelLoadResult>;
  private engine?: WebLlmEngine;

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
        .then((engine) => {
          this.engine = engine as WebLlmEngine;
          return { ok: true } as const;
        })
        .catch((cause: unknown) => {
          this.engine = undefined;
          this.loadPromise = undefined;
          return {
            ok: false,
            phase: "initialization",
            reason: "initialization-failed",
            cause,
          } as const;
        });
    }

    return this.loadPromise;
  }

  async summarize(
    markdown: string,
    onProgress: (progress: ModelLoadProgress) => void,
    signal?: AbortSignal,
  ): Promise<SummaryResult> {
    if (signal?.aborted) {
      return { ok: false, reason: "aborted" };
    }

    const loaded = await this.load(onProgress, signal);
    if (!loaded.ok) {
      return loaded;
    }
    if (signal?.aborted) {
      return { ok: false, reason: "aborted" };
    }

    try {
      onProgress({ progress: 1, text: "Generazione riassunto…" });
      const response = await this.engine!.chat.completions.create({
        messages: [
          {
            role: "system",
            content:
              "Riassumi il documento in italiano in massimo 120 parole. Mantieni i fatti e non inventare informazioni.",
          },
          { role: "user", content: markdown },
        ],
        temperature: 0.2,
        max_tokens: 160,
      });
      if (signal?.aborted) {
        return { ok: false, reason: "aborted" };
      }
      const summary = (response as { choices?: Array<{ message?: { content?: unknown } }> })
        .choices?.[0]?.message?.content;
      if (typeof summary !== "string" || !summary.trim()) {
        return {
          ok: false,
          phase: "generation",
          reason: "generation-failed",
          cause: new Error("WebLLM returned an empty summary"),
        };
      }
      return { ok: true, summary: summary.trim() };
    } catch (cause: unknown) {
      return { ok: false, phase: "generation", reason: "generation-failed", cause };
    }
  }
}
