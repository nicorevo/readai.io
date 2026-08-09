// ai-generated: Codex | human-reviewed: yes | date: 2026-07-23
/** @vitest-environment jsdom */

import { describe, expect, it, beforeEach, vi } from "vitest";
import { createReaderShell } from "../../src/ui/ReaderShell";
import { loadPrefs, savePrefs } from "../../src/lib/storage";

describe("ReaderShell UI", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.dataset.theme = "";
    document.documentElement.style.removeProperty("--font-size");
  });

  it("renders the shell with top bar and content", () => {
    const shell = createReaderShell();
    expect(shell.querySelector(".reader-topbar")).toBeTruthy();
    expect(shell.querySelector(".icon-button")).toBeTruthy();
    expect(shell.querySelector(".reader-article")).toBeTruthy();
    expect(shell.querySelector(".reader-title")?.textContent).toBe("READAI.IO");
  });

  it("uses saved preferences for theme and font size", () => {
    savePrefs({ theme: "dark", fontSize: 1.4 });
    createReaderShell();
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.style.getPropertyValue("--font-size")).toBe("1.4rem");
  });

  it("toggles the theme and persists preference", () => {
    savePrefs({ theme: "light", fontSize: 1 });
    const shell = createReaderShell();
    const themeButton = shell.querySelector("button[title='Cambia tema']") as HTMLButtonElement;
    expect(themeButton).toBeTruthy();

    themeButton.click();
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(loadPrefs().theme).toBe("dark");

    themeButton.click();
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(loadPrefs().theme).toBe("light");
  });

  it("adjusts font size with A+ and A- buttons", () => {
    savePrefs({ theme: "light", fontSize: 1 });
    const shell = createReaderShell();
    const increaseButton = shell.querySelector("button[title='Aumenta dimensione del carattere']") as HTMLButtonElement;
    const decreaseButton = shell.querySelector("button[title='Riduci dimensione del carattere']") as HTMLButtonElement;

    expect(increaseButton).toBeTruthy();
    expect(decreaseButton).toBeTruthy();

    increaseButton.click();
    expect(document.documentElement.style.getPropertyValue("--font-size")).toBe("1.1rem");
    expect(loadPrefs().fontSize).toBe(1.1);

    decreaseButton.click();
    expect(document.documentElement.style.getPropertyValue("--font-size")).toBe("1rem");
    expect(loadPrefs().fontSize).toBe(1);
  });

  it("does not render the share button", () => {
    savePrefs({ theme: "light", fontSize: 1 });
    const shell = createReaderShell();
    const shareButton = shell.querySelector("button[title='Condividi questa app o link']");
    expect(shareButton).toBeNull();
  });

  it("opens and closes the index panel via the indice button", () => {
    savePrefs({ theme: "light", fontSize: 1 });
    const shell = createReaderShell();
    const indexButton = shell.querySelector("button[title='Indice']") as HTMLButtonElement;
    expect(indexButton).toBeTruthy();

    indexButton.click();
    expect(shell.classList.contains("index-open")).toBe(true);

    indexButton.click();
    expect(shell.classList.contains("index-open")).toBe(false);
  });

  it("creates buttons in open/paste/index/A+/A-/theme order", () => {
    savePrefs({ theme: "light", fontSize: 1 });
    const shell = createReaderShell();
    const buttons = Array.from(shell.querySelectorAll(".fab-actions button")).map((btn) => btn.title);

    expect(buttons).toEqual([
      "Apri file",
      "Incolla dalla clipboard",
      "Compilazione guidata",
      "Riassumi documento",
      "Indice",
      "Aumenta dimensione del carattere",
      "Riduci dimensione del carattere",
      "Cambia tema",
    ]);
  });

  // ai-generated: Codex | human-reviewed: yes | date: 2026-07-23
  it("opens one injected guided modal with the current Markdown and closes the FAB", async () => {
    const open = vi.fn();
    const element = document.createElement("dialog");
    const createInterviewModal = vi.fn().mockResolvedValue({ element, open });
    const shell = createReaderShell({ createInterviewModal });
    const menu = shell.querySelector<HTMLButtonElement>("button[title='Apri menu azioni']")!;
    const guided = shell.querySelector<HTMLButtonElement>("button[title='Compilazione guidata']")!;

    menu.click();
    guided.click();
    guided.click();
    await vi.waitFor(() => expect(open).toHaveBeenCalledOnce());

    expect(createInterviewModal).toHaveBeenCalledOnce();
    expect(open).toHaveBeenCalledWith(expect.stringContaining("Welcome to READAI.IO"), guided);
    expect(shell.querySelector(".fab-actions")?.classList.contains("open")).toBe(false);
    expect(shell.contains(element)).toBe(true);
  });

  it("starts the summary after guided document confirmation", async () => {
    let callbacks!: Parameters<NonNullable<Parameters<typeof createReaderShell>[0]["createInterviewModal"]>>[0];
    const summarize = vi.fn().mockResolvedValue({ ok: true as const, summary: "Riassunto guidato" });
    const createInterviewModal = vi.fn((value) => {
      callbacks = value;
      return { element: document.createElement("dialog"), open: vi.fn() };
    });
    const shell = createReaderShell({ createInterviewModal, llmService: { summarize } });
    shell.querySelector<HTMLButtonElement>("button[title='Compilazione guidata']")!.click();
    await vi.waitFor(() => expect(callbacks).toBeDefined());
    callbacks.onComplete({ markdown: "# Documento guidato\n" });
    await vi.waitFor(() => expect(summarize).toHaveBeenCalledWith(
      "# Documento guidato\n",
      expect.any(Function),
      expect.any(AbortSignal),
    ));
  });

  it("recovers after guided modal factory failure without exposing its cause", async () => {
    const createInterviewModal = vi.fn()
      .mockRejectedValueOnce(new Error("secret native failure"))
      .mockResolvedValueOnce({ element: document.createElement("dialog"), open: vi.fn() });
    const shell = createReaderShell({ createInterviewModal });
    const guided = shell.querySelector<HTMLButtonElement>("button[title='Compilazione guidata']")!;

    guided.click();
    await vi.waitFor(() => expect(shell.textContent).toContain("Compilazione guidata non disponibile"));
    expect(shell.textContent).not.toContain("secret native failure");
    guided.click();
    await vi.waitFor(() => expect(createInterviewModal).toHaveBeenCalledTimes(2));
  });

  it("lazily creates the production guided modal without loading the model or checking WebGPU", async () => {
    const shell = createReaderShell();
    const guided = shell.querySelector<HTMLButtonElement>("button[title='Compilazione guidata']")!;

    guided.click();
    await vi.waitFor(() => expect(shell.querySelector("dialog")).toBeTruthy());

    expect(shell.querySelector("dialog")?.textContent).toContain("Compilazione guidata");
    expect(shell.querySelector("dialog")?.textContent).toContain("Compilazione locale");
  });

  it("treats preview as a reversible transaction and commits only on completion", async () => {
    let callbacks!: Parameters<NonNullable<Parameters<typeof createReaderShell>[0]["createInterviewModal"]>>[0];
    const open = vi.fn();
    const createInterviewModal = vi.fn((value) => {
      callbacks = value;
      return { element: document.createElement("dialog"), open };
    });
    const shell = createReaderShell({ createInterviewModal });
    const guided = shell.querySelector<HTMLButtonElement>("button[title='Compilazione guidata']")!;

    guided.click();
    await vi.waitFor(() => expect(open).toHaveBeenCalledOnce());
    callbacks.onPreview("# Anteprima\n\n## Sezione nuova\n");
    expect(shell.querySelector(".reader-article")?.textContent).toContain("Anteprima");
    expect(shell.querySelector(".index-tree")?.textContent).toContain("Sezione nuova");
    expect(shell.textContent).toContain("Anteprima non confermata");
    expect(shell.querySelector<HTMLButtonElement>("button[title='Apri file']")?.disabled).toBe(true);

    callbacks.onCancel("ignored callback value");
    expect(shell.querySelector(".reader-article")?.textContent).toContain("Welcome to READAI.IO");
    expect(shell.querySelector<HTMLElement>(".guided-status")?.hidden).toBe(true);

    guided.click();
    await vi.waitFor(() => expect(open).toHaveBeenCalledTimes(2));
    callbacks.onPreview("# Documento confermato\n");
    callbacks.onComplete({ markdown: "# Documento confermato\n" });
    guided.click();
    await vi.waitFor(() => expect(open).toHaveBeenCalledTimes(3));
    expect(open.mock.calls[2][0]).toBe("# Documento confermato\n");
  });

  it("builds an index tree from rendered headings", () => {
    savePrefs({ theme: "light", fontSize: 1 });
    const shell = createReaderShell();
    const indexTree = shell.querySelector(".index-tree");
    expect(indexTree).toBeTruthy();
    expect(indexTree?.querySelectorAll("li").length).toBeGreaterThan(0);
  });

  it("closes the index after navigating to a heading", () => {
    savePrefs({ theme: "light", fontSize: 1 });
    const shell = createReaderShell();
    const heading = shell.querySelector(".reader-article h2") as HTMLElement;
    const indexButton = shell.querySelector("button[title='Indice']") as HTMLButtonElement;
    indexButton.click();

    const firstIndexItem = shell.querySelector(".index-item") as HTMLElement;
    firstIndexItem.click();

    expect(shell.classList.contains("index-open")).toBe(false);
    expect(document.activeElement).not.toBe(firstIndexItem);
    expect(heading).toBeTruthy();
  });

  it("pastes content from clipboard into the document", async () => {
    savePrefs({ theme: "light", fontSize: 1 });
    const shell = createReaderShell();
    const pasteButton = shell.querySelector("button[title='Incolla dalla clipboard']") as HTMLButtonElement;
    expect(pasteButton).toBeTruthy();

    Object.assign(navigator, {
      clipboard: {
        readText: vi.fn().mockResolvedValue("# Nuovo documento dal clipboard\n\nContenuto incollato."),
      },
    });

    pasteButton.click();
    await Promise.resolve();

    const article = shell.querySelector(".reader-article") as HTMLElement;
    expect(article.textContent).toContain("Nuovo documento dal clipboard");
    expect(article.textContent).toContain("Contenuto incollato.");
  });

  it("summarizes the current document in a dedicated panel", async () => {
    let resolveSummary!: (result: { ok: true; summary: string }) => void;
    const summarize = vi.fn(
      () => new Promise<{ ok: true; summary: string }>((resolve) => (resolveSummary = resolve)),
    );
    const shell = createReaderShell({ llmService: { summarize } });
    const summarizeButton = shell.querySelector("button[title='Riassumi documento']") as HTMLButtonElement;

    summarizeButton.click();
    expect(shell.querySelector(".summary-panel")?.textContent).toContain("Caricamento");
    expect(summarize).toHaveBeenCalledWith(
      expect.stringContaining("Welcome to READAI.IO"),
      expect.any(Function),
      expect.any(AbortSignal),
    );

    resolveSummary({ ok: true, summary: "Questo è il riassunto." });
    await Promise.resolve();
    await Promise.resolve();

    expect(shell.querySelector(".summary-panel")?.textContent).toContain("Questo è il riassunto.");
    expect(shell.querySelector(".reader-article")?.textContent).toContain("Welcome to READAI.IO");
  });

  it("cancels an in-flight summary", () => {
    const summarize = vi.fn(() => new Promise(() => undefined));
    const shell = createReaderShell({ llmService: { summarize } });
    shell.querySelector<HTMLButtonElement>("button[title='Riassumi documento']")?.click();

    shell.querySelector<HTMLButtonElement>("button[title='Annulla riassunto']")?.click();

    expect(shell.querySelector(".summary-panel")?.textContent).toContain("Annullato");
  });

  it("distinguishes initialization failures and logs their diagnostic cause", async () => {
    const cause = new Error("artifact download failed");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const summarize = vi.fn().mockResolvedValue({
      ok: false as const,
      phase: "initialization" as const,
      reason: "initialization-failed" as const,
      cause,
    });
    const shell = createReaderShell({ llmService: { summarize } });

    shell.querySelector<HTMLButtonElement>("button[title='Riassumi documento']")?.click();
    await vi.waitFor(() =>
      expect(shell.querySelector(".summary-panel")?.textContent).toContain(
        "Impossibile inizializzare il modello",
      ),
    );

    expect(shell.querySelector(".summary-panel")?.textContent).not.toContain(cause.message);
    expect(consoleError).toHaveBeenCalledWith(
      "WebLLM summary initialization failed",
      cause,
    );
  });

  it("distinguishes generation failures and logs their diagnostic cause", async () => {
    const cause = new Error("device lost");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const summarize = vi.fn().mockResolvedValue({
      ok: false as const,
      phase: "generation" as const,
      reason: "generation-failed" as const,
      cause,
    });
    const shell = createReaderShell({ llmService: { summarize } });

    shell.querySelector<HTMLButtonElement>("button[title='Riassumi documento']")?.click();
    await vi.waitFor(() =>
      expect(shell.querySelector(".summary-panel")?.textContent).toContain(
        "Impossibile generare il riassunto",
      ),
    );

    expect(shell.querySelector(".summary-panel")?.textContent).not.toContain(cause.message);
    expect(consoleError).toHaveBeenCalledWith(
      "WebLLM summary generation failed",
      cause,
    );
  });

  it("renders model progress as text instead of HTML", () => {
    const summarize = vi.fn(async (_markdown, onProgress) => {
      onProgress({ progress: 0.2, text: "<img src=x onerror=alert(1)>" });
      return new Promise<never>(() => undefined);
    });
    const shell = createReaderShell({ llmService: { summarize } });

    shell.querySelector<HTMLButtonElement>("button[title='Riassumi documento']")?.click();

    expect(shell.querySelector(".summary-panel img")).toBeNull();
    expect(shell.querySelector(".summary-panel")?.textContent).toContain("<img");
  });

  it("explains the secure-context requirement when WebGPU is unavailable", async () => {
    const shell = createReaderShell();
    shell.querySelector<HTMLButtonElement>("button[title='Riassumi documento']")?.click();
    await vi.waitFor(() =>
      expect(shell.querySelector(".summary-panel")?.textContent).toContain(
        "WebGPU non disponibile",
      ),
    );

    expect(shell.querySelector(".summary-panel")?.textContent).toContain(
      "WebGPU non disponibile",
    );
  });
});
