// ai-generated: Codex | human-reviewed: yes | date: 2026-07-31
/** @vitest-environment jsdom */
import { describe, expect, it, vi } from "vitest";
import { renderDeclarativeField, renderDeclarativeListField, renderDeclarativeReviewValue } from "../../src/ui/interviewModalView";
import type { TemplateFieldModel } from "../../src/lib/template-runtime/validatedTemplateModel";

const base = (overrides: Partial<TemplateFieldModel> = {}): TemplateFieldModel => ({
  id: "answer",
  type: "string",
  required: true,
  question: 'Domanda <script>alert("x")</script>',
  guidance: {
    purpose: "Scopo",
    explanation: "Aiuto literal",
    validExamples: [], invalidExamples: [], semanticCriteria: [], clarificationTopics: [],
  },
  validation: { kind: "string", trim: false, minLength: 0 },
  ...overrides,
});

describe("declarative interview field view", () => {
  it("renders question/help and technical text literally, and submits exact raw strings", () => {
    const onSubmit = vi.fn();
    const section = renderDeclarativeField({
      field: base(), candidate: "  raw answer  ", canSkip: false,
      technicalIssues: [{ field: "answer", code: "too-short" }], onSubmit, onSkip: vi.fn(),
    });
    const input = section.querySelector("input")!;
    expect(section.querySelector("script")).toBeNull();
    expect(section.querySelector("h3")?.textContent).toContain("<script>");
    expect(section.querySelector(".declarative-field-help")?.textContent).toBe("Aiuto literal");
    expect(section.querySelector(".declarative-field-technical")?.textContent).toContain("Controlla");
    input.value = "  nuovo valore  ";
    section.querySelector("form")!.dispatchEvent(new SubmitEvent("submit", { bubbles: true, cancelable: true }));
    expect(onSubmit).toHaveBeenCalledWith("  nuovo valore  ");
  });

  it("prefers the field-level help message when the YAML provides one", () => {
    const section = renderDeclarativeField({
      field: base({ help: "Formato: +39 333 1234567" }),
      canSkip: false, onSubmit: vi.fn(), onSkip: vi.fn(),
    });
    expect(section.querySelector(".declarative-field-help")?.textContent).toBe("Formato: +39 333 1234567");
  });

  it("uses validated enum and boolean options and preserves false", () => {
    const enumSubmit = vi.fn();
    const enumSection = renderDeclarativeField({
      field: base({ type: "enum", validation: { kind: "enum", options: ["Uno", "Due"] } }),
      canSkip: true, onSubmit: enumSubmit, onSkip: vi.fn(),
    });
    const select = enumSection.querySelector("select")!;
    select.value = "Due";
    enumSection.querySelector("form")!.dispatchEvent(new SubmitEvent("submit", { bubbles: true }));
    expect(enumSubmit).toHaveBeenCalledWith("Due");
    expect(enumSection.querySelector("[data-action='skip']")).toBeTruthy();

    const booleanSubmit = vi.fn();
    const booleanSection = renderDeclarativeField({
      field: base({ type: "boolean", validation: { kind: "boolean", trueValues: ["Sì"], falseValues: ["No"] } }),
      canSkip: false, onSubmit: booleanSubmit, onSkip: vi.fn(),
    });
    const boolean = booleanSection.querySelector("select")!;
    boolean.value = "false";
    booleanSection.querySelector("form")!.dispatchEvent(new SubmitEvent("submit", { bubbles: true }));
    expect(booleanSubmit).toHaveBeenCalledWith(false);
  });

  it("submits complete string lists in row order without delimiter parsing", () => {
    const onSubmit = vi.fn();
    const section = renderDeclarativeListField({
      field: base({
        type: "string-list",
        required: false,
        validation: { kind: "string-list", minItems: 0, maxItems: 3, trimItems: false },
      }),
      candidate: ["  Ada  ", "Grace"], canSkip: true, onSubmit, onSkip: vi.fn(),
    });
    const inputs = section.querySelectorAll<HTMLInputElement>("input[name='item']");
    inputs[0].value = "  Ada Lovelace  ";
    [...section.querySelectorAll<HTMLButtonElement>("button")].find(({ textContent }) => textContent === "Aggiungi")?.click();
    expect(section.querySelectorAll("input[name='item']")).toHaveLength(3);
    const rows = section.querySelectorAll<HTMLInputElement>("input[name='item']");
    rows[2].value = "  New  ";
    section.querySelector("form")!.dispatchEvent(new SubmitEvent("submit", { bubbles: true }));
    expect(onSubmit).toHaveBeenCalledWith(["  Ada Lovelace  ", "Grace", "  New  "]);
  });

  it("labels multiple list rows and disables add at the configured maximum", () => {
    const section = renderDeclarativeListField({
      field: base({
        id: "attendees",
        type: "string-list",
        required: false,
        validation: { kind: "string-list", minItems: 0, maxItems: 2, trimItems: true },
      }),
      candidate: ["Ada", "Grace"], canSkip: false, onSubmit: vi.fn(), onSkip: vi.fn(),
    });
    expect(section.querySelectorAll("input[aria-label^='Elemento']")).toHaveLength(2);
    expect([...section.querySelectorAll("button")].find(({ textContent }) => textContent === "Aggiungi")?.disabled).toBe(true);
  });

  it.each([
    ["text", "zero"], ["boolean", "No"], ["number", "0"], ["list", "Ada, Grace"], ["empty", "—"],
  ])("renders review %s values without truthiness fallback", (_label, expected) => {
    const value = _label === "boolean" ? false : _label === "number" ? 0 : _label === "list" ? ["Ada", "Grace"] : _label === "empty" ? undefined : "zero";
    expect(renderDeclarativeReviewValue(value as never).textContent).toBe(expected);
  });

  it("keeps semantic clarification distinct and exposes override only when eligible", () => {
    const onOverride = vi.fn();
    const section = renderDeclarativeField({
      field: base(), canSkip: false, busy: true, overrideEligible: true,
      semanticExplanation: "Spiegazione semantica", semanticClarification: "Quale dettaglio?",
      onSubmit: vi.fn(), onSkip: vi.fn(), onOverride,
    });
    expect(section.querySelector(".declarative-field-help")?.textContent).toBe("Aiuto literal");
    expect(section.querySelector(".declarative-field-semantic-explanation")?.textContent).toBe("Spiegazione semantica");
    expect(section.querySelector(".declarative-field-clarification")?.textContent).toBe("Quale dettaglio?");
    expect(section.querySelector("input")?.disabled).toBe(true);
    section.querySelector<HTMLButtonElement>("[data-action='override']")!.click();
    expect(onOverride).toHaveBeenCalledOnce();
  });
});
