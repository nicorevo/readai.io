// ai-generated: Codex | human-reviewed: yes | date: 2026-07-30
import { describe, expect, it } from "vitest";
import { loadTemplateYaml } from "../../src/lib/template-runtime/templateLoader";
import {
  projectSemanticField,
  viewValidatedTemplate,
} from "../../src/lib/template-runtime/validatedTemplateModel";
import { minimalTemplateFixture } from "../fixtures/templates/schema-v1-fixtures";

describe("validated template model view", () => {
  it("preserves the loader-owned frozen value without copying or repairing it", () => {
    const loaded = loadTemplateYaml(JSON.stringify(minimalTemplateFixture));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;

    const model = viewValidatedTemplate(loaded.value);

    expect(model).toBe(loaded.value);
    expect(Object.isFrozen(model)).toBe(true);
    expect(Object.isFrozen(model.fields)).toBe(true);
  });

  it("exposes the exact deeply frozen YAML guidance and conversation budget", () => {
    const loaded = loadTemplateYaml(JSON.stringify(minimalTemplateFixture));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;

    const model = viewValidatedTemplate(loaded.value);
    const guidance = model.fields[0]?.guidance;

    expect(guidance).toEqual({
      purpose: "Raccogliere il valore richiesto dal campo.",
      explanation: "Inserisci un valore coerente con la domanda.",
      validExamples: ["Valore pertinente"],
      invalidExamples: ["Risposta non pertinente"],
      semanticCriteria: ["Il valore risponde direttamente alla domanda."],
      clarificationTopics: ["Chiedere il dettaglio mancante senza suggerire la risposta."],
    });
    expect(model.conversation.maxClarificationsPerField).toBe(2);
    expect(Object.isFrozen(guidance)).toBe(true);
    expect(Object.isFrozen(guidance?.validExamples)).toBe(true);
    expect(Object.isFrozen(guidance?.invalidExamples)).toBe(true);
    expect(Object.isFrozen(guidance?.semanticCriteria)).toBe(true);
    expect(Object.isFrozen(guidance?.clarificationTopics)).toBe(true);
  });

  it("projects only the frozen current-field semantic allowlist", () => {
    const loaded = loadTemplateYaml(JSON.stringify(minimalTemplateFixture));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;

    const model = viewValidatedTemplate(loaded.value);
    const projection = projectSemanticField(loaded.value, "title");

    expect(projection).toEqual({
      template: { id: "event-record", version: 1 },
      field: {
        id: "title",
        type: "string",
        question: "Qual è il titolo dell'evento?",
        guidance: model.fields[0]?.guidance,
      },
      maxClarificationsPerField: 2,
    });
    expect(Reflect.ownKeys(projection ?? {})).toEqual([
      "template",
      "field",
      "maxClarificationsPerField",
    ]);
    expect(Reflect.ownKeys(projection?.template ?? {})).toEqual(["id", "version"]);
    expect(Reflect.ownKeys(projection?.field ?? {})).toEqual(["id", "type", "question", "guidance"]);
    expect(Reflect.ownKeys(projection?.field.guidance ?? {})).toEqual([
      "purpose",
      "explanation",
      "validExamples",
      "invalidExamples",
      "semanticCriteria",
      "clarificationTopics",
    ]);
    expect(projection?.field.guidance).toBe(model.fields[0]?.guidance);
    expect(Object.isFrozen(projection)).toBe(true);
    expect(Object.isFrozen(projection?.template)).toBe(true);
    expect(Object.isFrozen(projection?.field)).toBe(true);
    expect(projectSemanticField(loaded.value, "validation")).toBeUndefined();
    expect(projectSemanticField(loaded.value, "__proto__")).toBeUndefined();
  });
});
