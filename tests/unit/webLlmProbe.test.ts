// ai-generated: Codex | human-reviewed: yes | date: 2026-08-03
import { describe, expect, it, vi } from "vitest";
import {
  verifyInterviewGeneration,
  verifySummaryGeneration,
} from "../e2e/fixtures/webllm-probe";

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

describe("structured interview WebLLM probe", () => {
  it("returns metadata only after every production template and clarification validate", async () => {
    const assess = vi.fn()
      .mockResolvedValueOnce({ ok: true, assessment: { classification: "accepted", explanation: "Coerente" } })
      .mockResolvedValueOnce({ ok: true, assessment: { classification: "accepted", explanation: "Coerente" } })
      .mockResolvedValueOnce({ ok: true, assessment: { classification: "accepted", explanation: "Coerente" } })
      .mockResolvedValueOnce({ ok: true, assessment: { classification: "accepted", explanation: "Coerente" } })
      .mockResolvedValueOnce({
        ok: true,
        assessment: {
          classification: "invalid",
          explanation: "Non pertinente",
          clarification: { topicIndex: 0, question: "Quale informazione vuoi aggiungere?" },
        },
      });
    const now = vi.fn().mockReturnValueOnce(100).mockReturnValueOnce(145);

    const result = await verifyInterviewGeneration({ assess }, now);

    expect(result).toEqual({
      modelId: "Llama-3.2-3B-Instruct-q4f16_1-MLC",
      elapsedMs: 45,
      validated: true,
    });
    expect(JSON.stringify(result)).not.toContain("Coerente");
    expect(assess).toHaveBeenCalledTimes(5);
    expect(assess).toHaveBeenNthCalledWith(1, expect.objectContaining({
      projection: expect.objectContaining({ template: { id: "event-record", version: 1 } }),
      candidate: "Incontro mensile",
    }));
    expect(assess).toHaveBeenNthCalledWith(2, expect.objectContaining({
      projection: expect.objectContaining({ template: { id: "meeting-card", version: 1 } }),
      candidate: "Assemblea pubblica sul quartiere",
    }));
    expect(assess).toHaveBeenNthCalledWith(3, expect.objectContaining({
      projection: expect.objectContaining({ template: { id: "seminar-publication", version: 1 } }),
      candidate: "Strategie per la mobilità sostenibile",
    }));
    expect(assess).toHaveBeenNthCalledWith(4, expect.objectContaining({
      projection: expect.objectContaining({ template: { id: "project-proposal-summary", version: 1 } }),
      candidate: "Quartieri verdi 2030",
    }));
    expect(assess).toHaveBeenNthCalledWith(5, expect.objectContaining({
      candidate: "Testo non relativo all'evento",
      budget: { used: 0, max: 2, canClarify: true },
    }));
  });

  it("reports the stable adapter failure without response content", async () => {
    const assess = vi.fn().mockResolvedValue({ ok: false, reason: "invalid-json" });

    await expect(verifyInterviewGeneration({ assess })).rejects.toThrow(
      "WebLLM semantic assessment verification failed: invalid-json",
    );
  });

  it("rejects a structurally valid but semantically non-accepted turn", async () => {
    const assess = vi.fn().mockResolvedValue({
      ok: true,
      assessment: { classification: "needs-clarification", explanation: "Serve un dettaglio." },
    });

    await expect(verifyInterviewGeneration({ assess })).rejects.toThrow(
      "WebLLM semantic assessment verification failed: classification-not-accepted",
    );
  });

  it("rejects a negative turn without a generated clarification", async () => {
    const assess = vi.fn()
      .mockResolvedValueOnce({ ok: true, assessment: { classification: "accepted", explanation: "Coerente" } })
      .mockResolvedValueOnce({ ok: true, assessment: { classification: "accepted", explanation: "Coerente" } })
      .mockResolvedValueOnce({ ok: true, assessment: { classification: "accepted", explanation: "Coerente" } })
      .mockResolvedValueOnce({ ok: true, assessment: { classification: "accepted", explanation: "Coerente" } })
      .mockResolvedValueOnce({
        ok: true,
        assessment: { classification: "invalid", explanation: "Non pertinente" },
      });

    await expect(verifyInterviewGeneration({ assess })).rejects.toThrow(
      "WebLLM semantic assessment verification failed: clarification-not-generated",
    );
  });
});
