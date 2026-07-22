// ai-generated: Codex | human-reviewed: yes | date: 2026-07-22
import {
  DEFAULT_MODEL_ID,
  WebLlmService,
} from "../../../src/llm/webLlmService";

export async function verifyModelLoad() {
  const service = new WebLlmService(DEFAULT_MODEL_ID);
  const result = await service.load(({ progress, text }) => {
    console.info(`[WebLLM ${Math.round(progress * 100)}%] ${text}`);
  });

  return { modelId: DEFAULT_MODEL_ID, result };
}
