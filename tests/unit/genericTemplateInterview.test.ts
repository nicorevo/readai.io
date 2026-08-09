// ai-generated: Codex | human-reviewed: yes | date: 2026-07-31
import { describe, expect, it } from "vitest";
import source from "../fixtures/templates/generic-runtime.yaml?raw";
import {
  createTemplateInterview,
  reduceTemplateInterview,
  type TemplateInterviewEvent,
  type TemplateInterviewState,
} from "../../src/lib/templateInterview";
import { loadTemplateYaml } from "../../src/lib/template-runtime/templateLoader";
import { createTemplateDefinitionRegistry } from "../../src/lib/templateRegistry";

function loadRegistry() {
  const loaded = loadTemplateYaml(source);
  if (!loaded.ok) throw new Error(`generic fixture must load: ${loaded.stage}`);
  return createTemplateDefinitionRegistry([loaded.value]);
}

function dispatch(state: TemplateInterviewState, event: TemplateInterviewEvent): TemplateInterviewState {
  const result = reduceTemplateInterview(state, event);
  if (!result.ok) throw new Error(`Unexpected transition failure: ${result.reason}`);
  return result.state;
}

function accept(state: TemplateInterviewState, candidate: unknown): TemplateInterviewState {
  if (state.phase !== "asking") throw new Error(`Expected asking, received ${state.phase}`);
  const assessing = dispatch(state, { type: "SUBMIT_CANDIDATE", candidate });
  if (assessing.phase !== "assessing") throw new Error(`Expected assessing, received ${assessing.phase}`);
  return dispatch(assessing, {
    type: "ASSESSMENT_RESULT",
    correlation: assessing.correlation,
    assessment: { classification: "accepted", explanation: "Valore coerente." },
  });
}

describe("generic template interview", () => {
  it("completes a non-event template using its injected YAML definition", () => {
    const registry = loadRegistry();
    const selection = {
      type: "SELECT_TEMPLATE" as const,
      templateId: "project-brief",
      templateVersion: 1,
      sessionId: "generic-session",
      referenceDate: "2026-07-31",
    };
    let state = createTemplateInterview("", registry.get);
    state = dispatch(state, selection);
    state = dispatch(state, { type: "CONSENT" });
    state = dispatch(state, { type: "MODEL_READY" });

    expect(state).toMatchObject({ phase: "asking", currentFieldId: "priority" });
    state = accept(state, "Alta");
    state = accept(state, "Aurora");
    state = accept(state, "Ada");
    state = accept(state, ["Design", "Delivery"]);

    expect(state).toMatchObject({ phase: "review-ready" });
    if (state.phase === "review-ready") {
      expect(state.previewMarkdown).toContain("# Aurora");
      expect(state.previewMarkdown).toContain("- Delivery");
    }
  });
});
