// ai-generated: Codex | human-reviewed: yes | date: 2026-08-03
import meetingCardTemplate from "../../../prompts/template-authoring/v1/examples/01-minimal-linear/template.yaml?validated-template";
import seminarPublicationTemplate from "../../../prompts/template-authoring/v1/examples/02-optional-conditional/template.yaml?validated-template";
import projectProposalSummaryTemplate from "../../../prompts/template-authoring/v1/examples/03-structured-cross-field/template.yaml?validated-template";
import type { ValidatedTemplateStructure } from "../template-runtime/templateSchemaBoundary";
import { viewValidatedTemplate } from "../template-runtime/validatedTemplateModel";

export function requireProductionReadyTemplateDefinitions(
  definitions: readonly ValidatedTemplateStructure[],
): readonly ValidatedTemplateStructure[] {
  for (const definition of definitions) {
    const model = viewValidatedTemplate(definition);
    const review = model.review;
    if (
      review.status !== "approved"
      || typeof review.functionalReviewedAt !== "string"
      || typeof review.developerReviewedAt !== "string"
      || !Array.isArray(review.uncertainties)
      || review.uncertainties.length !== 0
    ) {
      throw new TypeError(`Template is not production-ready: ${model.template.id}`);
    }
  }
  return Object.freeze([...definitions]);
}

export const productionTemplateDefinitions = requireProductionReadyTemplateDefinitions([
  meetingCardTemplate,
  seminarPublicationTemplate,
  projectProposalSummaryTemplate,
]);
