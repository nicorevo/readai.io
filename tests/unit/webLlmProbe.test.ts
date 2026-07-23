// ai-generated: Codex | human-reviewed: yes | date: 2026-07-23
import { describe, expect, it, vi } from "vitest";
import { verifySummaryGeneration } from "../e2e/fixtures/webllm-probe";

describe("real WebLLM verifier probe", () => {
  it("succeeds only after receiving a non-empty model completion", async () => {
    const summarize = vi.fn().mockResolvedValue({ ok: true, summary: "OK" });

    await expect(verifySummaryGeneration({ summarize })).resolves.toMatchObject({
      summary: "OK",
    });
    expect(summarize).toHaveBeenCalledWith(
      expect.stringContaining("verifica"),
      expect.any(Function),
    );
  });

  it("rethrows the original WebLLM diagnostic cause", async () => {
    const cause = new Error("model download failed");
    const summarize = vi.fn().mockResolvedValue({
      ok: false,
      phase: "initialization",
      reason: "initialization-failed",
      cause,
    });

    await expect(verifySummaryGeneration({ summarize })).rejects.toBe(cause);
  });
});
