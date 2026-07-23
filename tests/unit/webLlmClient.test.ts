// ai-generated: Codex | human-reviewed: yes | date: 2026-07-23
import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_MODEL_ID,
  WebLlmService,
} from "../../src/llm/webLlmService";

describe("WebLlmService", () => {
  it("exposes the model used by the application and runtime verifier", () => {
    expect(DEFAULT_MODEL_ID).toBe("Llama-3.2-1B-Instruct-q4f16_1-MLC");
  });

  it("loads once after explicit consent and forwards progress", async () => {
    let resolveEngine!: (engine: object) => void;
    const createEngine = vi.fn(
      () => new Promise<object>((resolve) => (resolveEngine = resolve)),
    );
    const service = new WebLlmService(DEFAULT_MODEL_ID, createEngine);
    const onProgress = vi.fn();

    expect(createEngine).not.toHaveBeenCalled();
    const firstLoad = service.load(onProgress);
    const secondLoad = service.load(onProgress);
    expect(createEngine).toHaveBeenCalledOnce();

    const config = createEngine.mock.calls[0][1];
    config.initProgressCallback({ progress: 0.5, timeElapsed: 2, text: "loading" });
    expect(onProgress).toHaveBeenCalledWith({ progress: 0.5, text: "loading" });

    resolveEngine({});
    await expect(firstLoad).resolves.toEqual({ ok: true });
    await expect(secondLoad).resolves.toEqual({ ok: true });
  });

  it("does not load when consent has already been aborted", async () => {
    const createEngine = vi.fn();
    const controller = new AbortController();
    controller.abort();
    const service = new WebLlmService(DEFAULT_MODEL_ID, createEngine);

    await expect(service.load(vi.fn(), controller.signal)).resolves.toEqual({
      ok: false,
      reason: "aborted",
    });
    expect(createEngine).not.toHaveBeenCalled();
  });

  it("returns a recoverable error and permits retry", async () => {
    const cause = new Error("device lost");
    const createEngine = vi
      .fn()
      .mockRejectedValueOnce(cause)
      .mockResolvedValueOnce({});
    const service = new WebLlmService(DEFAULT_MODEL_ID, createEngine);

    await expect(service.load(vi.fn())).resolves.toEqual({
      ok: false,
      phase: "initialization",
      reason: "initialization-failed",
      cause,
    });
    await expect(service.load(vi.fn())).resolves.toEqual({ ok: true });
    expect(createEngine).toHaveBeenCalledTimes(2);
  });

  it("summarizes the document in Italian after loading the engine", async () => {
    const create = vi.fn().mockResolvedValue({
      chat: {
        completions: {
          create: vi.fn().mockResolvedValue({
            choices: [{ message: { content: "Riassunto in italiano." } }],
          }),
        },
      },
    });
    const service = new WebLlmService(DEFAULT_MODEL_ID, create);

    await expect(service.summarize("# Documento\n\nContenuto", vi.fn())).resolves.toEqual({
      ok: true,
      summary: "Riassunto in italiano.",
    });

    const engine = await create.mock.results[0].value;
    expect(engine.chat.completions.create).toHaveBeenCalledWith({
      messages: [
        {
          role: "system",
          content: expect.stringContaining("italiano"),
        },
        { role: "user", content: "# Documento\n\nContenuto" },
      ],
      temperature: 0.2,
      max_tokens: 160,
    });
  });

  it("returns a recoverable summary error when generation fails", async () => {
    const cause = new Error("GPU");
    const create = vi.fn().mockResolvedValue({
      chat: { completions: { create: vi.fn().mockRejectedValue(cause) } },
    });
    const service = new WebLlmService(DEFAULT_MODEL_ID, create);

    await expect(service.summarize("Testo", vi.fn())).resolves.toEqual({
      ok: false,
      phase: "generation",
      reason: "generation-failed",
      cause,
    });
  });

  it("reports an empty model response as a diagnosable generation failure", async () => {
    const create = vi.fn().mockResolvedValue({
      chat: {
        completions: {
          create: vi.fn().mockResolvedValue({ choices: [{ message: { content: " " } }] }),
        },
      },
    });
    const service = new WebLlmService(DEFAULT_MODEL_ID, create);

    const result = await service.summarize("Testo", vi.fn());

    expect(result).toMatchObject({
      ok: false,
      phase: "generation",
      reason: "generation-failed",
      cause: expect.any(Error),
    });
  });
});
