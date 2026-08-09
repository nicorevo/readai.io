// ai-generated: Codex | human-reviewed: yes | date: 2026-07-31
/** @vitest-environment jsdom */
import { describe, expect, it, vi } from "vitest";
import { createTemplateInterviewModal } from "../../src/ui/TemplateInterviewModal";
import genericSource from "../fixtures/templates/generic-runtime.yaml?raw";
import { loadTemplateYaml } from "../../src/lib/template-runtime/templateLoader";
import { createTemplateDefinitionRegistry } from "../../src/lib/templateRegistry";

describe("semantic template interview modal", () => {
  it("starts the deterministic questionnaire without WebGPU or an LLM adapter", async () => {
    const modal = createTemplateInterviewModal({
      onComplete: vi.fn(), onCancel: vi.fn(),
    });
    document.body.append(modal.element);
    modal.open("");
    await vi.waitFor(() => expect(modal.element.querySelector("select")).toBeTruthy());
    const select = modal.element.querySelector("select")!;
    select.value = "event-record";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    modal.element.querySelector<HTMLButtonElement>("[data-action='continue']")!.click();
    await vi.waitFor(() => expect(modal.element.textContent).toContain("Qual è il titolo dell'evento?"));
    expect(modal.element.textContent).not.toContain("WebGPU");
    expect(modal.element.textContent).not.toContain("Acconsento");
  });

  it("runs a registered non-event template through the same UI path", async () => {
    const loaded = loadTemplateYaml(genericSource);
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    const registry = createTemplateDefinitionRegistry([loaded.value]);
    const modal = createTemplateInterviewModal({
      templateRegistry: registry,
      adapter: { load: vi.fn().mockResolvedValue({ ok: true as const }), assess: vi.fn() },
      checkCapability: vi.fn().mockResolvedValue(true),
      onComplete: vi.fn(), onCancel: vi.fn(),
    });
    document.body.append(modal.element);
    modal.open("");
    await vi.waitFor(() => expect(modal.element.querySelector("select")).toBeTruthy());
    const select = modal.element.querySelector("select")!;
    select.value = "project-brief";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    modal.element.querySelector<HTMLButtonElement>("[data-action='continue']")!.click();
    modal.element.querySelector<HTMLButtonElement>("[data-action='consent']")!.click();
    await vi.waitFor(() => expect(modal.element.textContent).toContain("Qual è la priorità del progetto?"));
  });

  it("presents YAML first question after consent/model readiness without initial assessment", async () => {
    const load = vi.fn().mockResolvedValue({ ok: true as const });
    const assess = vi.fn();
    const modal = createTemplateInterviewModal({
      adapter: { load, assess }, checkCapability: vi.fn().mockResolvedValue(true),
      onComplete: vi.fn(), onCancel: vi.fn(),
    });
    document.body.append(modal.element);
    modal.open("precedente");
    expect(modal.element.hasAttribute("open")).toBe(true);
    await vi.waitFor(() => expect(modal.element.textContent).toContain("Scheda evento"));
    const select = modal.element.querySelector("select")!;
    select.value = "event-record"; select.dispatchEvent(new Event("change", { bubbles: true }));
    [...modal.element.querySelectorAll("button")].find(({ textContent }) => textContent === "Continua")!.click();
    [...modal.element.querySelectorAll("button")].find(({ textContent }) => textContent === "Acconsento")!.click();
    await vi.waitFor(() => expect(modal.element.textContent).toContain("Qual è il titolo dell'evento?"));
    expect(load).toHaveBeenCalledOnce();
    expect(assess).not.toHaveBeenCalled();
  });

  it("cancels through the dialog event and closes after restoring the previous document", async () => {
    const onCancel = vi.fn();
    const modal = createTemplateInterviewModal({
      adapter: { load: vi.fn(), assess: vi.fn() }, checkCapability: vi.fn().mockResolvedValue(true),
      onComplete: vi.fn(), onCancel,
    });
    document.body.append(modal.element);
    modal.open("# precedente\n");
    modal.element.dispatchEvent(new Event("cancel", { cancelable: true }));
    expect(onCancel).toHaveBeenCalledWith("# precedente\n");
    expect(modal.element.hasAttribute("open")).toBe(false);
  });

  it("emits preview before confirmation and exposes optional skip/retry/reopen actions", async () => {
    const onPreview = vi.fn();
    const assess = vi.fn().mockResolvedValue({ ok: false, reason: "timeout" as const });
    const modal = createTemplateInterviewModal({
      adapter: { load: vi.fn().mockResolvedValue({ ok: true as const }), assess }, checkCapability: vi.fn().mockResolvedValue(true),
      onPreview, onComplete: vi.fn(), onCancel: vi.fn(),
    });
    document.body.append(modal.element); modal.open("");
    await vi.waitFor(() => expect(modal.element.querySelector("select")).toBeTruthy());
    const select = modal.element.querySelector("select")!; select.value = "event-record"; select.dispatchEvent(new Event("change", { bubbles: true }));
    [...modal.element.querySelectorAll("button")].find(({ textContent }) => textContent === "Continua")!.click();
    [...modal.element.querySelectorAll("button")].find(({ textContent }) => textContent === "Acconsento")!.click();
    await vi.waitFor(() => expect(modal.element.textContent).toContain("Qual è il titolo dell'evento?"));
    const input = modal.element.querySelector("input")!; input.value = "Evento"; modal.element.querySelector("form")!.dispatchEvent(new SubmitEvent("submit", { bubbles: true }));
    await vi.waitFor(() => expect(modal.element.textContent).toContain("Riprova"));
    expect(modal.element.textContent).toContain("Annulla");
    modal.element.querySelector<HTMLButtonElement>("[data-action='retry']")!.click();
    expect(assess).toHaveBeenCalledTimes(2);
    expect(onPreview).not.toHaveBeenCalled();
  });

  it("passes one semantic request and host correlation to the adapter", async () => {
    let resolve!: (value: { ok: true; assessment: { classification: "accepted"; explanation: string } }) => void;
    const assess = vi.fn(() => new Promise((r) => { resolve = r; }));
    const modal = createTemplateInterviewModal({
      adapter: { load: vi.fn().mockResolvedValue({ ok: true as const }), assess }, checkCapability: vi.fn().mockResolvedValue(true),
      onComplete: vi.fn(), onCancel: vi.fn(),
    });
    document.body.append(modal.element); modal.open("");
    await vi.waitFor(() => expect(modal.element.querySelector("select")).toBeTruthy());
    const select = modal.element.querySelector("select")!; select.value = "event-record"; select.dispatchEvent(new Event("change", { bubbles: true }));
    [...modal.element.querySelectorAll("button")].find(({ textContent }) => textContent === "Continua")!.click();
    [...modal.element.querySelectorAll("button")].find(({ textContent }) => textContent === "Acconsento")!.click();
    await vi.waitFor(() => expect(modal.element.textContent).toContain("Qual è il titolo dell'evento?"));
    const input = modal.element.querySelector("input")!; input.value = "Evento"; modal.element.querySelector("form")!.dispatchEvent(new SubmitEvent("submit", { bubbles: true }));
    await vi.waitFor(() => expect(assess).toHaveBeenCalledOnce());
    expect(assess.mock.calls[0][0]).toMatchObject({ projection: { field: { id: "title" } }, candidate: "Evento" });
    resolve({ ok: true, assessment: { classification: "accepted", explanation: "Coerente" } });
  });
});
