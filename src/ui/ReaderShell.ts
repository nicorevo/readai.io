// ai-generated: Codex | human-reviewed: yes | date: 2026-07-23
import { renderMarkdown } from "../lib/markdown";
import { loadPrefs, savePrefs, ViewerPrefs } from "../lib/storage";
import type {
  ModelLoadProgress,
  SummaryResult,
  WebLlmService,
} from "../llm/webLlmService";

type SummaryService = Pick<WebLlmService, "summarize">;
// ai-generated: Codex | human-reviewed: yes | date: 2026-07-23
type GuidedCallbacks = Readonly<{
  onPreview(markdown: string): void;
  onComplete(result: Readonly<{ markdown: string }>): void;
  onCancel(previousMarkdown: string): void;
}>;
type GuidedModalHandle = Readonly<{
  element: HTMLDialogElement;
  open(previousMarkdown: string, trigger?: HTMLElement): void;
}>;
export type InterviewModalFactory = (callbacks: GuidedCallbacks) => GuidedModalHandle | Promise<GuidedModalHandle>;
export type ReaderShellOptions = Readonly<{ llmService?: SummaryService; createInterviewModal?: InterviewModalFactory }>;

const SAMPLE_MARKDOWN = `# Welcome to READAI.IO

_A fast, light, beautiful AI reader for Markdown, math, notes, and code._

> Clean reading, instant rendering, and a calm workspace for long-form content.

## What READAI.IO can do

- Open Markdown files from your device
- Paste text directly from clipboard
- Navigate quickly using the side index
- Adjust font size for the perfect reading view
- Switch themes seamlessly between light and dark

## Beautiful rendering

- Elegant headings, quotes, and lists
- Inline math: $E = mc^2$
- Display math:

\[\int_{0}^{\pi} \sin(x)\,dx = 2\]
- Syntax-highlighted code blocks
- Task lists, tables, and callouts

## Starting guide

- [x] Open a Markdown file
- [ ] Paste new content
- [ ] Jump to sections with the index
- [ ] Change theme and font size

### Example code

\`\`\`ts
function greet(name: string): string {
  return \`Hello, \${name}!\`;
}

console.log(greet("READAI.IO"));
\`\`\`

### Note

> This reader is made to feel like a clean page of paper, not a crowded editor.

Enjoy the experience.
`;

export function createReaderShell(options: ReaderShellOptions = {}): HTMLElement {
  const prefs = loadPrefs();
  let llmService = options.llmService;
  applyTheme(prefs.theme);
  applyFontSize(prefs.fontSize);

  const container = document.createElement("div");
  container.className = "reader-shell";

  const topbar = document.createElement("header");
  topbar.className = "reader-topbar";
  const title = document.createElement("div");
  title.className = "reader-title";
  topbar.append(title);

  let currentFileName = "";
  let currentMarkdown = SAMPLE_MARKDOWN;
  let summaryController: AbortController | undefined;
  let guidedModal: GuidedModalHandle | undefined;
  let guidedStarting = false;
  let guidedActive = false;
  let guidedSnapshot = "";
  let productionServicePromise: Promise<WebLlmService> | undefined;

  function updateTitle() {
    title.textContent = currentFileName ? `READAI.IO – ${currentFileName}` : "READAI.IO";
  }

  updateTitle();

  const main = document.createElement("main");
  main.className = "reader-main";

  const indexPanel = document.createElement("aside");
  indexPanel.className = "reader-index-panel";
  indexPanel.innerHTML = `
    <div class="index-header">Indice</div>
    <nav class="index-tree" aria-label="Indice del documento"></nav>
  `;

  const content = document.createElement("section");
  content.className = "reader-content";
  const article = document.createElement("article");
  article.className = "reader-article";
  content.append(article);

  const summaryPanel = document.createElement("aside");
  summaryPanel.className = "summary-panel";
  summaryPanel.hidden = true;

  const guidedStatus = document.createElement("p");
  guidedStatus.className = "guided-status";
  guidedStatus.setAttribute("role", "status");
  guidedStatus.hidden = true;

  main.append(indexPanel, content);

  const fabContainer = document.createElement("div");
  fabContainer.className = "fab-container";

  const fabActions = document.createElement("div");
  fabActions.className = "fab-actions";

  const indexButton = createIconButton(indexIcon(), "Indice");
  const openButton = createIconButton(folderIcon(), "Apri file");
  const pasteButton = createIconButton(clipboardIcon(), "Incolla dalla clipboard");
  const guidedButton = createIconButton("✎", "Compilazione guidata");
  const increaseButton = createIconButton(plusIcon(), "Aumenta dimensione del carattere");
  const decreaseButton = createIconButton(minusIcon(), "Riduci dimensione del carattere");
  const themeButton = createIconButton(themeIcon(prefs.theme), "Cambia tema");
  const summarizeButton = createIconButton("✦", "Riassumi documento");

  fabActions.append(openButton, pasteButton, guidedButton, summarizeButton, indexButton, increaseButton, decreaseButton, themeButton);

  const fabToggle = createIconButton(menuIcon(), "Apri menu azioni");
  fabToggle.classList.add("fab-main");
  fabContainer.append(fabToggle, fabActions);

  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = ".md,text/markdown";
  fileInput.style.display = "none";

  fileInput.addEventListener("change", async () => {
    if (guidedActive || guidedStarting) return;
    const file = fileInput.files?.[0];
    if (!file) {
      return;
    }
    currentFileName = file.name;
    updateTitle();
    const text = await file.text();
    renderContent(text);
  });

  container.addEventListener("dragover", (event) => {
    event.preventDefault();
    container.classList.add("drop-target");
  });

  container.addEventListener("dragleave", () => {
    container.classList.remove("drop-target");
  });

  container.addEventListener("drop", async (event) => {
    event.preventDefault();
    container.classList.remove("drop-target");
    if (guidedActive || guidedStarting) return;
    const file = event.dataTransfer?.files?.[0];
    if (!file || (!file.type.includes("markdown") && !file.name.endsWith(".md"))) {
      return;
    }
    currentFileName = file.name;
    updateTitle();
    const text = await file.text();
    renderContent(text);
  });

  indexButton.addEventListener("click", toggleIndex);
  openButton.addEventListener("click", () => fileInput.click());
  pasteButton.addEventListener("click", pasteClipboard);
  decreaseButton.addEventListener("click", () => {
    prefs.fontSize = clampFontSize(prefs.fontSize - 0.1);
    applyFontSize(prefs.fontSize);
    savePrefs(prefs);
  });
  increaseButton.addEventListener("click", () => {
    prefs.fontSize = clampFontSize(prefs.fontSize + 0.1);
    applyFontSize(prefs.fontSize);
    savePrefs(prefs);
  });
  themeButton.addEventListener("click", () => {
    prefs.theme = prefs.theme === "dark" ? "light" : "dark";
    applyTheme(prefs.theme);
    updateThemeButton();
    savePrefs(prefs);
  });

  summarizeButton.addEventListener("click", summarizeDocument);
  guidedButton.addEventListener("click", startGuidedInterview);

  fabToggle.addEventListener("click", () => {
    fabActions.classList.toggle("open");
  });

  function updateThemeButton() {
    themeButton.innerHTML = themeIcon(prefs.theme);
  }

  // ai-generated: Codex | human-reviewed: yes | date: 2026-07-23
  function finishGuidedInterview() {
    guidedActive = false;
    fabActions.classList.add("open");
    guidedButton.focus();
    container.classList.remove("previewing-document");
    guidedStatus.hidden = true;
    openButton.disabled = false;
    pasteButton.disabled = false;
  }

  // ai-generated: Codex | human-reviewed: yes | date: 2026-07-23
  function ensureProductionService(): Promise<WebLlmService> {
    productionServicePromise ??= import("../llm/webLlmService")
      .then(({ DEFAULT_MODEL_ID, WebLlmService: Service }) => new Service(DEFAULT_MODEL_ID))
      .catch((cause: unknown) => {
        productionServicePromise = undefined;
        throw cause;
      });
    return productionServicePromise;
  }

  async function createProductionInterview(callbacks: GuidedCallbacks): Promise<GuidedModalHandle> {
    const [{ createTemplateInterviewModal }, { ProductionSemanticAssessmentAdapter }, { detectWebGpu }, service] = await Promise.all([
      import("./TemplateInterviewModal"),
      import("../llm/semanticAssessmentAdapter").then(({ ProductionSemanticAssessmentAdapter }) => ({ ProductionSemanticAssessmentAdapter })),
      import("../llm/webLlmClient"),
      ensureProductionService(),
    ]);
    return createTemplateInterviewModal({
      adapter: new ProductionSemanticAssessmentAdapter(service),
      checkCapability: async () => (await detectWebGpu()).supported,
      ...callbacks,
    });
  }

  function previewGuidedDocument(markdown: string) {
    if (!guidedActive) return;
    renderContent(markdown, false);
    container.classList.add("previewing-document");
    guidedStatus.textContent = "Anteprima non confermata";
    guidedStatus.hidden = false;
  }

  function completeGuidedDocument(result: Readonly<{ markdown: string }>) {
    if (!guidedActive) return;
    renderContent(result.markdown);
    finishGuidedInterview();
  }

  function cancelGuidedDocument() {
    if (!guidedActive) return;
    renderContent(guidedSnapshot);
    finishGuidedInterview();
  }

  async function startGuidedInterview() {
    fabActions.classList.remove("open");
    if (guidedStarting || guidedActive) return;
    guidedStarting = true;
    guidedSnapshot = currentMarkdown;
    openButton.disabled = true;
    pasteButton.disabled = true;
    guidedStatus.hidden = true;
    try {
      if (!guidedModal) {
        const factory = options.createInterviewModal ?? createProductionInterview;
        guidedModal = await factory({
          onPreview: previewGuidedDocument,
          onComplete: completeGuidedDocument,
          onCancel: cancelGuidedDocument,
        });
        container.append(guidedModal.element);
      }
      guidedActive = true;
      guidedModal.open(currentMarkdown, guidedButton);
    } catch {
      guidedModal = undefined;
      openButton.disabled = false;
      pasteButton.disabled = false;
      guidedStatus.textContent = "Compilazione guidata non disponibile.";
      guidedStatus.hidden = false;
    } finally {
      guidedStarting = false;
    }
  }

  function renderContent(markdown: string, commit = true) {
    if (commit) currentMarkdown = markdown;
    article.innerHTML = renderMarkdown(markdown);
    buildIndex();
  }

  async function summarizeDocument() {
    summaryController?.abort();
    summaryController = new AbortController();
    renderSummaryStatus("Caricamento modello…", true);

    try {
      if (!llmService) {
        const { detectWebGpu } = await import("../llm/webLlmClient");
        if (!(await detectWebGpu()).supported) {
          renderSummaryStatus(
            "WebGPU non disponibile. Usa localhost o HTTPS per caricare il modello.",
            false,
          );
          return;
        }
        llmService = await ensureProductionService();
      }
      const result = await llmService.summarize(
        currentMarkdown,
        updateSummaryProgress,
        summaryController.signal,
      );
      renderSummaryResult(result);
    } catch {
      renderSummaryStatus("Impossibile generare il riassunto.", false);
    } finally {
      summaryController = undefined;
    }
  }

  function updateSummaryProgress(progress: ModelLoadProgress) {
    renderSummaryStatus(`${progress.text} (${Math.round(progress.progress * 100)}%)`, true);
  }

  function renderSummaryResult(result: SummaryResult) {
    if (result.ok) {
      summaryPanel.hidden = false;
      summaryPanel.innerHTML = `<div class="summary-header"><strong>Riassunto</strong></div><p class="summary-result"></p>`;
      summaryPanel.querySelector(".summary-result")!.textContent = result.summary;
      return;
    }
    if (result.reason === "aborted") {
      renderSummaryStatus("Annullato", false);
      return;
    }

    console.error(`WebLLM summary ${result.phase} failed`, result.cause);
    const message =
      result.phase === "initialization"
        ? "Impossibile inizializzare il modello. Controlla la console del browser."
        : "Impossibile generare il riassunto. Controlla la console del browser.";
    renderSummaryStatus(message, false);
  }

  function renderSummaryStatus(message: string, cancellable: boolean) {
    summaryPanel.hidden = false;
    const header = document.createElement("div");
    header.className = "summary-header";
    const label = document.createElement("strong");
    label.textContent = message;
    header.append(label);
    summaryPanel.replaceChildren(header);
    if (cancellable) {
      const cancelButton = document.createElement("button");
      cancelButton.type = "button";
      cancelButton.className = "summary-cancel";
      cancelButton.title = "Annulla riassunto";
      cancelButton.textContent = "Annulla";
      cancelButton.addEventListener("click", () => {
        summaryController?.abort();
        renderSummaryStatus("Annullato", false);
      });
      summaryPanel.append(cancelButton);
    }
  }

  function buildIndex() {
    const nav = indexPanel.querySelector<HTMLDivElement>(".index-tree")!;
    nav.innerHTML = "";

    const headings = article.querySelectorAll("h1,h2,h3,h4");
    if (headings.length === 0) {
      nav.innerHTML = `<div class="index-empty">Nessun titolo disponibile</div>`;
      return;
    }

    const rootList = document.createElement("ul");
    const stack: Array<{ level: number; list: HTMLElement }> = [{ level: 1, list: rootList }];

    headings.forEach((heading) => {
      const level = Number(heading.tagName[1]);
      if (!heading.id) {
        heading.id = `heading-${Math.random().toString(36).slice(2, 10)}`;
      }

      const item = document.createElement("li");
      item.className = `index-item level-${level}`;
      item.textContent = heading.textContent || "";
      item.tabIndex = 0;
      item.addEventListener("click", () => {
        document.getElementById(heading.id!)?.scrollIntoView({ behavior: "smooth", block: "start" });
        closeIndex();
      });
      item.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          item.click();
        }
      });

      while (stack.length > 1 && level <= stack[stack.length - 1].level) {
        stack.pop();
      }

      const currentList = stack[stack.length - 1].list;
      currentList.appendChild(item);

      if (level > stack[stack.length - 1].level) {
        const sublist = document.createElement("ul");
        item.appendChild(sublist);
        stack.push({ level, list: sublist });
      }
    });

    nav.appendChild(rootList);
  }

  async function pasteClipboard() {
    if (guidedActive || guidedStarting) return;
    if (!navigator.clipboard?.readText) {
      return;
    }

    try {
      const text = await navigator.clipboard.readText();
      if (text.trim().length) {
        renderContent(text);
      }
    } catch {
      // Clipboard access failed silently.
    }
  }

  function toggleIndex() {
    container.classList.toggle("index-open");
  }

  function closeIndex() {
    container.classList.remove("index-open");
  }

  function isWideScreen() {
    return window.matchMedia?.("(min-width: 900px)")?.matches ?? false;
  }

  renderContent(SAMPLE_MARKDOWN);
  container.append(topbar, guidedStatus, summaryPanel, main, fabContainer, fileInput);
  return container;
}

function createIconButton(icon: string, title: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "icon-button";
  button.innerHTML = icon;
  button.title = title;
  return button;
}

function folderIcon() {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />
    </svg>
  `;
}

function clipboardIcon() {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
      <path d="M9 7h6" />
    </svg>
  `;
}

function indexIcon() {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 6h11" />
      <path d="M9 12h11" />
      <path d="M9 18h11" />
      <path d="M4 6h.01" />
      <path d="M4 12h.01" />
      <path d="M4 18h.01" />
    </svg>
  `;
}

function plusIcon() {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 7v10" />
      <path d="M7 12h10" />
    </svg>
  `;
}

function minusIcon() {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 12h10" />
    </svg>
  `;
}

function themeIcon(theme: ViewerPrefs["theme"]) {
  if (theme === "dark") {
    return `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M15.9 14.9a5 5 0 1 1-6.8-6.8 6.5 6.5 0 1 0 6.8 6.8z" />
      </svg>
    `;
  }

  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="M4.93 4.93l1.41 1.41" />
      <path d="M17.66 17.66l1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="M4.93 19.07l1.41-1.41" />
      <path d="M17.66 6.34l1.41-1.41" />
    </svg>
  `;
}

function menuIcon() {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h16" />
    </svg>
  `;
}

function applyTheme(theme: ViewerPrefs["theme"]) {
  document.documentElement.dataset.theme = theme;
}

function applyFontSize(fontSize: number) {
  document.documentElement.style.setProperty("--font-size", `${fontSize}rem`);
}

function clampFontSize(value: number) {
  return Math.min(2, Math.max(0.75, Number(value.toFixed(2))));
}
