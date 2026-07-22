// ai-generated: Codex | human-reviewed: yes | date: 2026-07-22
import "./styles/app.css";
import { mountApp } from "./app";
import { registerAppServiceWorker } from "./lib/serviceWorkerRegistration";

mountApp(document.getElementById("app")!);
void registerAppServiceWorker();
