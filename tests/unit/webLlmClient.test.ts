// ai-generated: Codex | human-reviewed: yes | date: 2026-07-22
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
    const createEngine = vi
      .fn()
      .mockRejectedValueOnce(new Error("device lost"))
      .mockResolvedValueOnce({});
    const service = new WebLlmService(DEFAULT_MODEL_ID, createEngine);

    await expect(service.load(vi.fn())).resolves.toEqual({
      ok: false,
      reason: "initialization-failed",
    });
    await expect(service.load(vi.fn())).resolves.toEqual({ ok: true });
    expect(createEngine).toHaveBeenCalledTimes(2);
  });
});
