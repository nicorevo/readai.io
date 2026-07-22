/** @vitest-environment jsdom */
// ai-generated: Codex | human-reviewed: yes | date: 2026-07-22

import { describe, expect, it, vi } from "vitest";
import { registerAppServiceWorker } from "../../src/lib/serviceWorkerRegistration";

describe("registerAppServiceWorker", () => {
  it("registers one module worker when the API is available", async () => {
    const registration = {} as ServiceWorkerRegistration;
    const register = vi.fn().mockResolvedValue(registration);
    const browser = { serviceWorker: { register } } as unknown as Navigator;

    const result = await registerAppServiceWorker(browser, "/assets/sw.js");

    expect(result).toBe(registration);
    expect(register).toHaveBeenCalledOnce();
    expect(register).toHaveBeenCalledWith("/assets/sw.js", { type: "module" });
  });

  it("returns null when service workers are unavailable", async () => {
    const result = await registerAppServiceWorker({} as Navigator, "/assets/sw.js");

    expect(result).toBeNull();
  });
});
