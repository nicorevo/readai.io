// ai-generated: Codex | human-reviewed: yes | date: 2026-07-30
import {
  CreateServiceWorkerMLCEngine,
  type InitProgressReport,
  type MLCEngineConfig,
} from "@mlc-ai/web-llm";

export const DEFAULT_MODEL_ID = "Llama-3.2-3B-Instruct-q4f16_1-MLC";
export const INTERVIEW_MAX_TOKENS = 256;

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
export type CompletionMessage = Readonly<{
  role: "system" | "user";
  content: string;
}>;
export type RawCompletionResult =
  | { ok: true; response: unknown }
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
        messages: readonly CompletionMessage[];
        temperature: number;
        max_tokens: number;
        stream?: false;
        response_format?: { type: "json_object"; schema: string };
      }): Promise<unknown>;
    };
  };
};

type EngineFactory = (
  modelId: string,
  config: MLCEngineConfig,
) => Promise<unknown>;

async function requestWorkerModelReset(): Promise<void> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator) || !navigator.serviceWorker.controller) return;
  const requestId = crypto.randomUUID();
  await new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => finish(new Error("reset-timeout")), 5_000);
    const onMessage = (event: MessageEvent<unknown>) => {
      const data = event.data;
      if (
        typeof data === "object" && data !== null &&
        "version" in data && data.version === 1 &&
        "type" in data && data.type === "reset-model" &&
        "requestId" in data && data.requestId === requestId &&
        "ok" in data && typeof data.ok === "boolean"
      ) finish(data.ok ? undefined : new Error("reset-failed"));
    };
    const finish = (error?: Error) => {
      window.clearTimeout(timeout);
      navigator.serviceWorker.removeEventListener("message", onMessage);
      error ? reject(error) : resolve();
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    navigator.serviceWorker.controller!.postMessage({ version: 1, type: "reset-model", requestId });
  });
}

export class WebLlmService {
  private loadPromise?: Promise<ModelLoadResult>;
  private engine?: WebLlmEngine;

  constructor(
    private readonly modelId: string,
    private readonly createEngine: EngineFactory = CreateServiceWorkerMLCEngine,
    private readonly recoverEngine: () => Promise<void> = requestWorkerModelReset,
  ) {}

  private async recover(): Promise<void> {
    this.engine = undefined;
    this.loadPromise = undefined;
    await this.recoverEngine().catch(() => undefined);
  }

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
        .catch(async (cause: unknown) => {
          await this.recover();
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
      await this.recover();
      return { ok: false, phase: "generation", reason: "generation-failed", cause };
    }
  }

  async completeJson(
    messages: readonly CompletionMessage[],
    schema: string,
    onProgress: (progress: ModelLoadProgress) => void,
    signal?: AbortSignal,
  ): Promise<RawCompletionResult> {
    if (signal?.aborted) return { ok: false, reason: "aborted" };
    const loaded = await this.load(onProgress, signal);
    if (!loaded.ok) return loaded;
    if (signal?.aborted) return { ok: false, reason: "aborted" };

    try {
      const response = await this.engine!.chat.completions.create({
        messages,
        temperature: 0,
        max_tokens: INTERVIEW_MAX_TOKENS,
        stream: false,
        response_format: { type: "json_object", schema },
      });
      if (signal?.aborted) return { ok: false, reason: "aborted" };
      return { ok: true, response };
    } catch (cause: unknown) {
      await this.recover();
      return { ok: false, phase: "generation", reason: "generation-failed", cause };
    }
  }
}
