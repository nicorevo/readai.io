// ai-generated: Codex | human-reviewed: yes | date: 2026-07-28
import "./styles/app.css";
import { mountApp } from "./app";
import { registerAppServiceWorker } from "./lib/serviceWorkerRegistration";

document.documentElement.dataset.buildId = import.meta.env.VITE_BUILD_ID || "production";
mountApp(document.getElementById("app")!);
void registerAppServiceWorker();
