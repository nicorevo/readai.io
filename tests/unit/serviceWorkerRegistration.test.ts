/** @vitest-environment jsdom */
// ai-generated: Codex | human-reviewed: yes | date: 2026-07-25

import { describe, expect, it, vi } from "vitest";
import { registerAppServiceWorker } from "../../src/lib/serviceWorkerRegistration";
import {
  APP_SERVICE_WORKER_URL,
  LEGACY_SERVICE_WORKER_URLS,
} from "../../src/lib/serviceWorkerContract";

describe("registerAppServiceWorker", () => {
  it("registers one module worker when the API is available", async () => {
    const registration = {} as ServiceWorkerRegistration;
    const register = vi.fn().mockResolvedValue(registration);
    const browser = { serviceWorker: { register } } as unknown as Navigator;

    const result = await registerAppServiceWorker(browser, "/assets/sw.js");

    expect(result).toBe(registration);
    expect(register).toHaveBeenCalledOnce();
    expect(register).toHaveBeenCalledWith("/assets/sw.js", {
      type: "module",
      updateViaCache: "none",
    });
  });

  it("uses the stable root worker URL by default", async () => {
    const register = vi.fn().mockResolvedValue({} as ServiceWorkerRegistration);
    const browser = { serviceWorker: { register } } as unknown as Navigator;

    await registerAppServiceWorker(browser);

    expect(register).toHaveBeenCalledWith(APP_SERVICE_WORKER_URL, {
      type: "module",
      updateViaCache: "none",
    });
  });

  it("keeps only the approved migration entrypoints", () => {
    expect(LEGACY_SERVICE_WORKER_URLS).toEqual([
      "/sw-cfe40d7e.js",
      "/sw-ee8acda4.js",
    ]);
    expect(Object.isFrozen(LEGACY_SERVICE_WORKER_URLS)).toBe(true);
  });

  it("returns null when service workers are unavailable", async () => {
    const result = await registerAppServiceWorker({} as Navigator, "/assets/sw.js");

    expect(result).toBeNull();
  });
});
