// ai-generated: Codex | human-reviewed: yes | date: 2026-07-28
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { VersionedBuildServer } from "./fixtures/versioned-build-server";

test("updates build A to B without unregistering the service worker", async ({ context, page }) => {
  test.setTimeout(120_000);
  const server = await VersionedBuildServer.start(resolve(".cache/service-worker-update"));
  const runtimeErrors: string[] = [];
  const workerErrors: unknown[] = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));
  const devTools = await context.newCDPSession(page);
  await devTools.send("ServiceWorker.enable");
  devTools.on("ServiceWorker.workerErrorReported", (error) => workerErrors.push(error));

  try {
    await page.goto(server.origin);
    await expect(page.locator("html")).toHaveAttribute("data-build-id", "a");
    await expect.poll(() => page.evaluate(
      () => navigator.serviceWorker.controller?.scriptURL ?? "",
    )).toBe(`${server.origin}/sw.js`);
    await page.evaluate(async () => {
      await caches.open("webllm/model-cache");
      await caches.open("unrelated-cache");
    });

    server.deploy("b");
    await page.reload();

    await expect(page.locator("html")).toHaveAttribute("data-build-id", "b");
    await expect.poll(() => page.evaluate(
      () => navigator.serviceWorker.controller?.scriptURL ?? "",
    )).toBe(`${server.origin}/sw.js`);
    await expect.poll(() => page.evaluate(async () => {
      const registrations = await navigator.serviceWorker.getRegistrations();
      return {
        count: registrations.length,
        waiting: registrations.some((registration) => registration.waiting !== null),
      };
    })).toEqual({ count: 1, waiting: false });
    await expect.poll(() => page.evaluate(async () => (await caches.keys()).sort()))
      .toEqual(expect.arrayContaining(["unrelated-cache", "webllm/model-cache"]));
    await expect.poll(() => page.evaluate(async () => (await caches.keys()).filter(
      (name) => name.startsWith("ai-markdown-viewer-cache-"),
    ))).toEqual(["ai-markdown-viewer-cache-v3-b"]);

    const capability = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      return new Promise<unknown>((resolveCapability, reject) => {
        const timeout = window.setTimeout(() => reject(new Error("Capability timeout")), 5_000);
        navigator.serviceWorker.addEventListener("message", (event) => {
          window.clearTimeout(timeout);
          resolveCapability(event.data);
        }, { once: true });
        registration.active?.postMessage({ version: 1, type: "capability" });
      });
    });
    expect(capability).toEqual({ version: 1, type: "capability", webGpu: false });

    await context.setOffline(true);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-build-id", "b");
    expect(runtimeErrors).toEqual([]);
    expect(workerErrors).toEqual([]);
  } finally {
    await context.setOffline(false);
    await server.stop();
  }
});

test("migrates a cached legacy shell to the stable worker without unregistering", async ({ context, page }) => {
  test.setTimeout(60_000);
  const server = await VersionedBuildServer.start(resolve(".cache/service-worker-legacy-update"));
  const workerErrors: unknown[] = [];
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  const devTools = await context.newCDPSession(page);
  await devTools.send("ServiceWorker.enable");
  devTools.on("ServiceWorker.workerErrorReported", (error) => workerErrors.push(error));

  try {
    server.deploy("legacy");
    await page.goto(server.origin);
    await expect(page.locator("html")).toHaveAttribute("data-build-id", "legacy");
    await expect.poll(() => page.evaluate(
      () => navigator.serviceWorker.controller?.scriptURL ?? "",
    )).toBe(`${server.origin}/sw-cfe40d7e.js`);
    await expect(page.locator("html")).toHaveAttribute("data-registration-ready", "true");
    await expect.poll(() => page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      return {
        installing: registration?.installing?.scriptURL ?? "",
        waiting: registration?.waiting?.scriptURL ?? "",
      };
    })).toEqual({ installing: "", waiting: "" });

    server.deploy("b");
    await expect(page.evaluate(async () => {
      const response = await fetch("/sw-cfe40d7e.js", { cache: "no-store" });
      return response.text();
    })).resolves.toContain("clients.claim");
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) throw new Error("Missing legacy registration");
      const controllerChanged = new Promise<void>((resolveController, rejectController) => {
        const timeout = window.setTimeout(() => rejectController(new Error("Controller change timeout")), 10_000);
        navigator.serviceWorker.addEventListener("controllerchange", () => {
          window.clearTimeout(timeout);
          resolveController();
        }, { once: true });
      });
      await registration.update();
      await controllerChanged;
    });
    await page.reload();

    const migrationState = () => page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      return {
        buildId: document.documentElement.dataset.buildId ?? "",
        controller: navigator.serviceWorker.controller?.scriptURL ?? "",
        installing: registration?.installing?.scriptURL ?? "",
        waiting: registration?.waiting?.scriptURL ?? "",
        active: registration?.active?.scriptURL ?? "",
        caches: (await caches.keys()).filter((name) => name.startsWith("ai-markdown-viewer-cache-")),
      };
    });
    let observedState: Awaited<ReturnType<typeof migrationState>> | undefined;
    try {
      await expect.poll(async () => (observedState = await migrationState()), { timeout: 15_000 }).toEqual({
        buildId: "b",
        controller: `${server.origin}/sw.js`,
        installing: "",
        waiting: "",
        active: `${server.origin}/sw.js`,
        caches: ["ai-markdown-viewer-cache-v3-b"],
      });
    } catch (error) {
      throw new Error(`Legacy migration failed: ${JSON.stringify({
        state: observedState, workerErrors, consoleErrors, requests: server.requests,
      })}`, { cause: error });
    }
    await expect.poll(() => page.evaluate(
      () => navigator.serviceWorker.controller?.scriptURL ?? "",
    )).toBe(`${server.origin}/sw.js`);
    await expect.poll(() => page.evaluate(async () => (await caches.keys()).filter(
      (name) => name.startsWith("ai-markdown-viewer-cache-"),
    ))).toEqual(["ai-markdown-viewer-cache-v3-b"]);
    expect(workerErrors).toEqual([]);
  } finally {
    await server.stop();
  }
});
