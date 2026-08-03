// ai-generated: Codex | human-reviewed: yes | date: 2026-07-30
import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_MODEL_ID,
  WebLlmService,
} from "../../src/llm/webLlmService";

describe("WebLlmService", () => {
  it("exposes the model used by the application and runtime verifier", () => {
    expect(DEFAULT_MODEL_ID).toBe("Llama-3.2-3B-Instruct-q4f16_1-MLC");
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
    const recoverEngine = vi.fn().mockResolvedValue(undefined);
    const service = new WebLlmService(DEFAULT_MODEL_ID, createEngine, recoverEngine);

    await expect(service.load(vi.fn())).resolves.toEqual({
      ok: false,
      phase: "initialization",
      reason: "initialization-failed",
      cause,
    });
    await expect(service.load(vi.fn())).resolves.toEqual({ ok: true });
    expect(createEngine).toHaveBeenCalledTimes(2);
    expect(recoverEngine).toHaveBeenCalledOnce();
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

  it("passes WebLLM a string JSON schema for constrained interview output", async () => {
    const raw = { choices: [{ message: { content: "{\"next\":{\"kind\":\"completed\"}}" } }] };
    const completion = vi.fn().mockResolvedValue(raw);
    const create = vi.fn().mockResolvedValue({
      chat: { completions: { create: completion } },
    });
    const service = new WebLlmService(DEFAULT_MODEL_ID, create);
    const messages = [
      { role: "system" as const, content: "JSON" },
      { role: "user" as const, content: "{}" },
    ];

    await expect(service.completeJson(messages, '{"type":"object","required":["next"]}', vi.fn())).resolves.toEqual({
      ok: true,
      response: raw,
    });
    expect(completion).toHaveBeenCalledWith({
      messages,
      temperature: 0,
      max_tokens: 256,
      stream: false,
      response_format: {
        type: "json_object",
        schema: expect.any(String),
      },
    });
    const options = completion.mock.calls[0][0];
    expect(JSON.parse(options.response_format.schema)).toMatchObject({
      type: "object",
      required: ["next"],
    });
  });

  it("uses the caller-supplied schema for JSON completion", async () => {
    const raw = { choices: [{ message: { content: '{"classification":"accepted"}' } }] };
    const completion = vi.fn().mockResolvedValue(raw);
    const create = vi.fn().mockResolvedValue({
      chat: { completions: { create: completion } },
    });
    const service = new WebLlmService(DEFAULT_MODEL_ID, create);
    const messages = [
      { role: "system" as const, content: "Return JSON" },
      { role: "user" as const, content: '{"candidate":"Evento"}' },
    ];
    const schema = '{"type":"object","required":["classification"]}';

    await expect(service.completeJson(messages, schema, vi.fn())).resolves.toEqual({
      ok: true,
      response: raw,
    });
    expect(completion).toHaveBeenCalledWith({
      messages,
      temperature: 0,
      max_tokens: 256,
      stream: false,
      response_format: { type: "json_object", schema },
    });
    expect(completion.mock.calls[0][0].messages).toBe(messages);
  });

  it("maps raw completion rejection while preserving its diagnostic cause", async () => {
    const cause = new Error("worker lost");
    const create = vi.fn().mockResolvedValue({
      chat: { completions: { create: vi.fn().mockRejectedValue(cause) } },
    });
    const recoverEngine = vi.fn().mockResolvedValue(undefined);
    const service = new WebLlmService(DEFAULT_MODEL_ID, create, recoverEngine);

    await expect(service.completeJson([], '{"type":"object"}', vi.fn())).resolves.toEqual({
      ok: false,
      phase: "generation",
      reason: "generation-failed",
      cause,
    });
    expect(recoverEngine).toHaveBeenCalledOnce();
  });

  it("does not complete when aborted while loading", async () => {
    let resolveEngine!: (engine: object) => void;
    const completion = vi.fn();
    const create = vi.fn(() => new Promise<object>((resolve) => (resolveEngine = resolve)));
    const service = new WebLlmService(DEFAULT_MODEL_ID, create);
    const controller = new AbortController();
    const result = service.completeJson([], '{"type":"object"}', vi.fn(), controller.signal);
    controller.abort();
    resolveEngine({ chat: { completions: { create: completion } } });

    await expect(result).resolves.toEqual({ ok: false, reason: "aborted" });
    expect(completion).not.toHaveBeenCalled();
  });
});
