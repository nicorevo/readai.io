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
      "Indice",
      "Aumenta dimensione del carattere",
      "Riduci dimensione del carattere",
      "Cambia tema",
    ]);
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
});
