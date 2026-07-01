import { createReaderShell } from "./ui/ReaderShell";

export function mountApp(root: HTMLElement) {
  root.innerHTML = "";
  root.appendChild(createReaderShell());
}
