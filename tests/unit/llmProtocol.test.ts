// ai-generated: Codex | human-reviewed: yes | date: 2026-07-22
import { describe, expect, it, vi } from "vitest";
import {
  PROTOCOL_VERSION,
  handleCapabilityRequest,
  handleModelResetRequest,
  isWorkerRequest,
  isWorkerResponse,
} from "../../src/llm/protocol";
import { detectWebGpu } from "../../src/llm/webLlmClient";

describe("document filler worker protocol", () => {
  it("accepts only the current capability request", () => {
    expect(isWorkerRequest({ version: PROTOCOL_VERSION, type: "capability" })).toBe(true);
    expect(isWorkerRequest({ version: 99, type: "capability" })).toBe(false);
    expect(isWorkerRequest({ version: PROTOCOL_VERSION, type: "unknown" })).toBe(false);
    expect(isWorkerRequest(null)).toBe(false);
  });

  it("accepts only a boolean capability response", () => {
    expect(
      isWorkerResponse({ version: PROTOCOL_VERSION, type: "capability", webGpu: true }),
    ).toBe(true);
    expect(
      isWorkerResponse({ version: PROTOCOL_VERSION, type: "capability", webGpu: "yes" }),
    ).toBe(false);
    expect(isWorkerResponse({ version: 0, type: "capability", webGpu: true })).toBe(false);
  });

  it("stops capability messages and keeps the async response alive", async () => {
    const postMessage = vi.fn();
    const stopImmediatePropagation = vi.fn();
    const pendingWork: Promise<unknown>[] = [];
    const waitUntil = vi.fn((work: Promise<unknown>) => pendingWork.push(work));
    const detectCapability = vi.fn().mockResolvedValue(false);

    const handled = handleCapabilityRequest(
      {
        data: { version: PROTOCOL_VERSION, type: "capability" },
        source: { postMessage },
        stopImmediatePropagation,
        waitUntil,
      },
      detectCapability,
    );

    expect(handled).toBe(true);
    expect(stopImmediatePropagation).toHaveBeenCalledOnce();
    expect(waitUntil).toHaveBeenCalledOnce();
    expect(postMessage).not.toHaveBeenCalled();

    await pendingWork[0];

    expect(detectCapability).toHaveBeenCalledOnce();
    expect(postMessage).toHaveBeenCalledOnce();
    expect(postMessage).toHaveBeenCalledWith({
      version: PROTOCOL_VERSION,
      type: "capability",
      webGpu: false,
    });
  });

  it("reports WebGPU unavailable when capability detection rejects", async () => {
    const postMessage = vi.fn();
    const pendingWork: Promise<unknown>[] = [];
    const event = {
      data: { version: PROTOCOL_VERSION, type: "capability" },
      source: { postMessage },
      stopImmediatePropagation: vi.fn(),
      waitUntil: (work: Promise<unknown>) => pendingWork.push(work),
    };

    expect(
      handleCapabilityRequest(event, () => Promise.reject(new Error("GPU"))),
    ).toBe(true);
    await Promise.all(pendingWork);

    expect(postMessage).toHaveBeenCalledWith({
      version: PROTOCOL_VERSION,
      type: "capability",
      webGpu: false,
    });
  });

  it("leaves WebLLM messages untouched for its implicit listener", () => {
    const postMessage = vi.fn();
    const stopImmediatePropagation = vi.fn();
    const waitUntil = vi.fn();
    const detectCapability = vi.fn();

    const handled = handleCapabilityRequest(
      {
        data: { kind: "reload", uuid: "request-1" },
        source: { postMessage },
        stopImmediatePropagation,
        waitUntil,
      },
      detectCapability,
    );

    expect(handled).toBe(false);
    expect(stopImmediatePropagation).not.toHaveBeenCalled();
    expect(waitUntil).not.toHaveBeenCalled();
    expect(detectCapability).not.toHaveBeenCalled();
    expect(postMessage).not.toHaveBeenCalled();
  });

  it("resets only the WebLLM engine and returns a correlated result", async () => {
    const postMessage = vi.fn();
    const pendingWork: Promise<unknown>[] = [];
    const reset = vi.fn().mockResolvedValue(undefined);
    const event = {
      data: { version: PROTOCOL_VERSION, type: "reset-model", requestId: "reset-1" },
      source: { postMessage },
      stopImmediatePropagation: vi.fn(),
      waitUntil: (work: Promise<unknown>) => pendingWork.push(work),
    };

    expect(handleModelResetRequest(event, reset)).toBe(true);
    await Promise.all(pendingWork);

    expect(reset).toHaveBeenCalledOnce();
    expect(postMessage).toHaveBeenCalledWith({
      version: PROTOCOL_VERSION,
      type: "reset-model",
      requestId: "reset-1",
      ok: true,
    });
  });
});

describe("detectWebGpu", () => {
  it("reports unsupported when the API is absent", async () => {
    await expect(detectWebGpu({})).resolves.toEqual({ supported: false });
  });

  it("reports unsupported when no adapter is available", async () => {
    const requestAdapter = vi.fn().mockResolvedValue(null);

    await expect(detectWebGpu({ gpu: { requestAdapter } })).resolves.toEqual({
      supported: false,
    });
  });

  it("reports support when an adapter is available", async () => {
    const requestAdapter = vi.fn().mockResolvedValue({});

    await expect(detectWebGpu({ gpu: { requestAdapter } })).resolves.toEqual({
      supported: true,
    });
  });

  it("reports unsupported when adapter detection fails", async () => {
    const requestAdapter = vi.fn().mockRejectedValue(new Error("device lost"));

    await expect(detectWebGpu({ gpu: { requestAdapter } })).resolves.toEqual({
      supported: false,
    });
  });
});
