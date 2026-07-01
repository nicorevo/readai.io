export type ViewerTheme = "light" | "dark";

export interface ViewerPrefs {
  theme: ViewerTheme;
  fontSize: number;
}

const STORAGE_KEY = "ai-markdown-viewer-prefs";

const DEFAULT_PREFS: ViewerPrefs = {
  theme: "light",
  fontSize: 1,
};

export function loadPrefs(): ViewerPrefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return DEFAULT_PREFS;
    }
    const parsed = JSON.parse(raw) as Partial<ViewerPrefs>;
    return {
      theme: parsed.theme === "dark" ? "dark" : "light",
      fontSize: typeof parsed.fontSize === "number" && parsed.fontSize >= 0.75 && parsed.fontSize <= 2 ? parsed.fontSize : 1,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(prefs: ViewerPrefs): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}
