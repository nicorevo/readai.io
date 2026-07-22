// ai-generated: Codex | human-reviewed: yes | date: 2026-07-22
import serviceWorkerUrl from "../sw.ts?worker&url";

export function registerAppServiceWorker(
  browser: Navigator = navigator,
  workerUrl: string = serviceWorkerUrl,
): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in browser)) {
    return Promise.resolve(null);
  }

  return browser.serviceWorker.register(workerUrl, { type: "module" });
}
