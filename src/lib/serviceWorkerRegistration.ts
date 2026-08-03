// ai-generated: Codex | human-reviewed: yes | date: 2026-08-02
import { APP_SERVICE_WORKER_URL } from "./serviceWorkerContract";

export function registerAppServiceWorker(
  browser: Navigator = navigator,
  workerUrl: string = APP_SERVICE_WORKER_URL,
): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in browser)) {
    return Promise.resolve(null);
  }

  return browser.serviceWorker.register(workerUrl, {
    type: "module",
    updateViaCache: "none",
  });
}
