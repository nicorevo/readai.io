import { ViewerPrefs, loadPrefs, savePrefs } from "../lib/storage";

export interface ThemeControlsProps {
  onChange: (prefs: ViewerPrefs) => void;
}

export function createThemeControls(onChange: (prefs: ViewerPrefs) => void): HTMLElement {
  const prefs = loadPrefs();

  const container = document.createElement("div");
  container.className = "theme-controls";

  const themeButton = document.createElement("button");
  themeButton.type = "button";
  themeButton.className = "toolbar-button";
  themeButton.textContent = prefs.theme === "dark" ? "Tema scuro" : "Tema chiaro";

  const larger = document.createElement("button");
  larger.type = "button";
  larger.className = "toolbar-button";
  larger.textContent = "A+";

  const smaller = document.createElement("button");
  smaller.type = "button";
  smaller.className = "toolbar-button";
  smaller.textContent = "A-";

  const update = (newPrefs: ViewerPrefs) => {
    savePrefs(newPrefs);
    themeButton.textContent = newPrefs.theme === "dark" ? "Tema scuro" : "Tema chiaro";
    onChange(newPrefs);
  };

  themeButton.addEventListener("click", () => {
    const nextTheme = prefs.theme === "dark" ? "light" : "dark";
    prefs.theme = nextTheme;
    update(prefs);
  });

  larger.addEventListener("click", () => {
    prefs.fontSize = Math.min(1.75, prefs.fontSize + 0.1);
    update(prefs);
  });

  smaller.addEventListener("click", () => {
    prefs.fontSize = Math.max(0.85, prefs.fontSize - 0.1);
    update(prefs);
  });

  container.append(themeButton, larger, smaller);
  return container;
}
