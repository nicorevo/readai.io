// ai-generated: Codex | human-reviewed: yes | date: 2026-07-22
import { describe, expect, it, vi } from "vitest";
import {
  PROTOCOL_VERSION,
  handleCapabilityRequest,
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

  it("stops capability messages before the WebLLM listener and responds once", () => {
    const postMessage = vi.fn();
    const stopImmediatePropagation = vi.fn();

    const handled = handleCapabilityRequest(
      {
        data: { version: PROTOCOL_VERSION, type: "capability" },
        source: { postMessage },
        stopImmediatePropagation,
      },
      false,
    );

    expect(handled).toBe(true);
    expect(stopImmediatePropagation).toHaveBeenCalledOnce();
    expect(postMessage).toHaveBeenCalledOnce();
    expect(postMessage).toHaveBeenCalledWith({
      version: PROTOCOL_VERSION,
      type: "capability",
      webGpu: false,
    });
  });

  it("leaves WebLLM messages untouched for its implicit listener", () => {
    const postMessage = vi.fn();
    const stopImmediatePropagation = vi.fn();

    const handled = handleCapabilityRequest(
      {
        data: { kind: "reload", uuid: "request-1" },
        source: { postMessage },
        stopImmediatePropagation,
      },
      true,
    );

    expect(handled).toBe(false);
    expect(stopImmediatePropagation).not.toHaveBeenCalled();
    expect(postMessage).not.toHaveBeenCalled();
  });
});

describe("detectWebGpu", () => {
  it("reports support without using network or storage", () => {
    expect(detectWebGpu({ gpu: {} })).toEqual({ supported: true });
    expect(detectWebGpu({})).toEqual({ supported: false });
  });
});
