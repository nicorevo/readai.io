// ai-generated: Codex | human-reviewed: yes | date: 2026-07-22
import { expect, test } from "@playwright/test";

test("activates the generated worker and reports WebGPU capability", async ({
  context,
  page,
}) => {
  const runtimeErrors: string[] = [];
  const workerErrors: unknown[] = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));
  const devTools = await context.newCDPSession(page);
  await devTools.send("ServiceWorker.enable");
  devTools.on("ServiceWorker.workerErrorReported", (error) =>
    workerErrors.push(error),
  );

  const serviceWorkerStarted = context.waitForEvent("serviceworker");
  await page.goto("/");
  const serviceWorker = await serviceWorkerStarted;
  expect(new URL(serviceWorker.url()).pathname).toMatch(
    /^\/sw-[a-f0-9]+\.js$/,
  );

  await expect.poll(() => context.serviceWorkers().length).toBe(1);
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const currentRegistration = await navigator.serviceWorker.getRegistration();
        return currentRegistration?.active?.state ?? "missing";
      }),
    )
    .toBe("activated");
  await expect
    .poll(() =>
      page.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? ""),
    )
    .toMatch(/\/sw-[a-f0-9]+\.js$/);

  const registrations = await page.evaluate(async () =>
    (await navigator.serviceWorker.getRegistrations()).map((item) => ({
      activeScriptUrl: item.active?.scriptURL ?? "",
      scope: item.scope,
    })),
  );
  expect(registrations).toHaveLength(1);
  expect(new URL(registrations[0].scope).pathname).toBe("/");

  const registration = await page.evaluate(async () => {
    const readyRegistration = await navigator.serviceWorker.getRegistration();
    return {
      scriptUrl: readyRegistration?.active?.scriptURL ?? "",
      state: readyRegistration?.active?.state ?? "missing",
    };
  });
  expect(registration.state).toBe("activated");
  expect(new URL(registration.scriptUrl).pathname).toMatch(
    /^\/sw-[a-f0-9]+\.js$/,
  );

  const capability = await page.evaluate(async () => {
    const readyRegistration = await navigator.serviceWorker.ready;
    const activeWorker = readyRegistration.active;
    if (!activeWorker) {
      throw new Error("The Task 6 service worker is not active");
    }

    return new Promise<unknown>((resolve, reject) => {
      const timeout = window.setTimeout(
        () => reject(new Error("Timed out waiting for worker capability")),
        5_000,
      );
      navigator.serviceWorker.addEventListener(
        "message",
        (event) => {
          window.clearTimeout(timeout);
          resolve(event.data);
        },
        { once: true },
      );
      activeWorker.postMessage({ version: 1, type: "capability" });
    });
  });

  expect(capability).toEqual({
    version: 1,
    type: "capability",
    webGpu: false,
  });
  expect(runtimeErrors).toEqual([]);
  expect(workerErrors).toEqual([]);
});
