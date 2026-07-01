import { renderMarkdown } from "../lib/markdown";

export function createMarkdownEditor(onRender: (html: string) => void): HTMLElement {
  const container = document.createElement("div");
  container.className = "editor-controls";

  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = ".md,text/markdown";
  fileInput.className = "hidden-file-input";

  const openButton = document.createElement("button");
  openButton.type = "button";
  openButton.className = "toolbar-button";
  openButton.textContent = "Apri file";
  openButton.addEventListener("click", () => fileInput.click());

  const pasteButton = document.createElement("button");
  pasteButton.type = "button";
  pasteButton.className = "toolbar-button";
  pasteButton.textContent = "Incolla";

  const overlay = document.createElement("div");
  overlay.className = "paste-overlay hidden";
  overlay.innerHTML = `
    <div class="paste-card">
      <h2>Incolla Markdown</h2>
      <textarea class="paste-textarea" placeholder="Incolla qui il testo Markdown..."></textarea>
      <div class="paste-actions">
        <button type="button" class="toolbar-button paste-submit">Render</button>
        <button type="button" class="toolbar-button paste-cancel">Chiudi</button>
      </div>
    </div>
  `;

  const textarea = overlay.querySelector<HTMLTextAreaElement>(".paste-textarea")!;
  const submit = overlay.querySelector<HTMLButtonElement>(".paste-submit")!;
  const cancel = overlay.querySelector<HTMLButtonElement>(".paste-cancel")!;

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    const text = await file.text();
    onRender(renderMarkdown(text));
    fileInput.value = "";
  });

  pasteButton.addEventListener("click", () => {
    overlay.classList.remove("hidden");
    textarea.focus();
  });

  submit.addEventListener("click", () => {
    onRender(renderMarkdown(textarea.value));
    overlay.classList.add("hidden");
    textarea.value = "";
  });

  cancel.addEventListener("click", () => {
    overlay.classList.add("hidden");
  });

  container.append(openButton, pasteButton, fileInput, overlay);
  return container;
}
