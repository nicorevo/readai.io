// ai-generated: Codex | human-reviewed: yes | date: 2026-07-23
import {
  DEFAULT_MODEL_ID,
  WebLlmService,
} from "../../../src/llm/webLlmService";

type SummaryVerifier = Pick<WebLlmService, "summarize">;

export async function verifySummaryGeneration(
  service: SummaryVerifier = new WebLlmService(DEFAULT_MODEL_ID),
) {
  const result = await service.summarize("# verifica\n\nRispondi soltanto con OK.", ({ progress, text }) => {
    console.info(`[WebLLM ${Math.round(progress * 100)}%] ${text}`);
  });

  if (!result.ok) {
    if (result.reason === "aborted") {
      throw new Error("WebLLM verification was aborted");
    }
    throw result.cause;
  }

  return { modelId: DEFAULT_MODEL_ID, summary: result.summary };
}
