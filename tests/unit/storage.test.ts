/** @vitest-environment jsdom */

import { describe, expect, it, beforeEach } from "vitest";
import { loadPrefs, savePrefs, ViewerPrefs } from "../../src/lib/storage";

describe("Viewer storage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("returns default preferences when localStorage is empty", () => {
    const prefs = loadPrefs();
    expect(prefs).toEqual({ theme: "light", fontSize: 1 });
  });

  it("persists and loads valid preferences", () => {
    const expected: ViewerPrefs = { theme: "dark", fontSize: 1.25 };
    savePrefs(expected);

    const loaded = loadPrefs();
    expect(loaded).toEqual(expected);
  });

  it("falls back to defaults for invalid stored preferences", () => {
    localStorage.setItem("ai-markdown-viewer-prefs", JSON.stringify({ theme: "blue", fontSize: 10 }));
    const prefs = loadPrefs();

    expect(prefs).toEqual({ theme: "light", fontSize: 1 });
  });
});
