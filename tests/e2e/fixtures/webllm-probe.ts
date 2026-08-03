// ai-generated: Codex | human-reviewed: yes | date: 2026-08-03
import {
  ProductionSemanticAssessmentAdapter,
} from "../../../src/llm/semanticAssessmentAdapter";
import {
  projectSemanticField,
  viewValidatedTemplate,
} from "../../../src/lib/template-runtime/validatedTemplateModel";
import {
  getTemplateDefinition,
  listTemplateDefinitions,
} from "../../../src/lib/templates";
import type { SemanticAssessmentPort } from "../../../src/lib/semanticAssessment";
import {
  DEFAULT_MODEL_ID,
  WebLlmService,
} from "../../../src/llm/webLlmService";

type SummaryVerifier = Pick<WebLlmService, "summarize">;
type InterviewVerifier = Pick<SemanticAssessmentPort, "assess">;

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

export async function verifyInterviewGeneration(
  adapter: InterviewVerifier = new ProductionSemanticAssessmentAdapter(new WebLlmService(DEFAULT_MODEL_ID)),
  now: () => number = () => performance.now(),
) {
  const startedAt = now();
  for (const definition of listTemplateDefinitions()) {
    const field = viewValidatedTemplate(definition).fields[0];
    const candidate = field?.guidance.validExamples[0];
    const projection = field && projectSemanticField(definition, field.id);
    if (!projection || !candidate) {
      throw new Error("WebLLM semantic assessment verification failed: invalid-request");
    }
    const acceptedResult = await adapter.assess({
      projection,
      candidate,
      budget: {
        used: projection.maxClarificationsPerField,
        max: projection.maxClarificationsPerField,
        canClarify: false,
      },
    });
    if (!acceptedResult.ok) {
      throw new Error(`WebLLM semantic assessment verification failed: ${acceptedResult.reason}`);
    }
    if (acceptedResult.assessment.classification !== "accepted") {
      throw new Error("WebLLM semantic assessment verification failed: classification-not-accepted");
    }
  }

  const definition = getTemplateDefinition("event-record");
  if (!definition) throw new Error("WebLLM semantic assessment verification failed: invalid-request");
  const descriptionProjection = projectSemanticField(definition, "description");
  if (!descriptionProjection) {
    throw new Error("WebLLM semantic assessment verification failed: invalid-request");
  }
  const clarificationResult = await adapter.assess({
    projection: descriptionProjection,
    candidate: "Testo non relativo all'evento",
    budget: {
      used: 0,
      max: descriptionProjection.maxClarificationsPerField,
      canClarify: true,
    },
  });
  if (!clarificationResult.ok) {
    throw new Error(`WebLLM semantic assessment verification failed: ${clarificationResult.reason}`);
  }
  if (
    clarificationResult.assessment.classification === "accepted" ||
    !clarificationResult.assessment.clarification
  ) {
    throw new Error("WebLLM semantic assessment verification failed: clarification-not-generated");
  }
  const elapsedMs = Math.max(0, Math.round(now() - startedAt));
  return Object.freeze({ modelId: DEFAULT_MODEL_ID, elapsedMs, validated: true as const });
}
