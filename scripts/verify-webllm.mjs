// ai-generated: Codex | human-reviewed: yes | date: 2026-07-22
import { unlink } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { build, preview } from "vite";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const probeOutput = resolve(projectRoot, "dist/model-load-probe.js");
const profilePath = resolve(projectRoot, ".cache/webllm-profile");
const baseUrl = "http://127.0.0.1:4173";
const modelLoadTimeoutMs = 10 * 60 * 1_000;

let context;
let server;

try {
  await build({ root: projectRoot });
  await build({
    root: projectRoot,
    configFile: false,
    build: {
      emptyOutDir: false,
      lib: {
        entry: resolve(projectRoot, "tests/e2e/fixtures/webllm-probe.ts"),
        formats: ["es"],
        fileName: () => "model-load-probe.js",
      },
      target: "esnext",
    },
  });

  server = await preview({
    root: projectRoot,
    preview: { host: "127.0.0.1", port: 4173, strictPort: true },
  });
  context = await chromium.launchPersistentContext(profilePath, {
    headless: true,
    args: [
      "--use-angle=vulkan",
      "--enable-features=Vulkan",
      "--disable-vulkan-surface",
    ],
  });

  const page = context.pages()[0] ?? (await context.newPage());
  page.on("console", (message) => console.log(message.text()));
  page.on("pageerror", (error) => console.error(error));
  page.on("response", (response) => {
    if (response.status() >= 400) {
      console.warn(`HTTP ${response.status()}: ${response.url()}`);
    }
  });
  const verificationUrl = `${baseUrl}/?webllm-verify=${Date.now()}`;
  await page.goto(verificationUrl);
  await page.evaluate(async () => {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((registration) => registration.unregister()));
  });
  await page.goto(`${verificationUrl}&fresh-worker=1`);

  const gpuAvailable = await page.evaluate(async () => {
    const adapter = await navigator.gpu?.requestAdapter();
    return adapter !== null && adapter !== undefined;
  });
  if (!gpuAvailable) {
    throw new Error("WebGPU adapter unavailable; run on a Vulkan-capable host");
  }

  let timeoutId;
  const timeout = new Promise((_, reject) => {
    timeoutId = setTimeout(
      () => reject(new Error("Timed out while initializing the WebLLM model")),
      modelLoadTimeoutMs,
    );
  });
  const verification = await Promise.race([
    page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) {
        await new Promise((resolveController) =>
          navigator.serviceWorker.addEventListener(
            "controllerchange",
            () => resolveController(),
            { once: true },
          ),
        );
      }
      const probe = await import("/model-load-probe.js");
      return probe.verifyModelLoad();
    }),
    timeout,
  ]).finally(() => clearTimeout(timeoutId));

  if (!verification.result.ok) {
    throw new Error(`Model initialization failed: ${verification.result.reason}`);
  }
  console.log(`Verified WebLLM model: ${verification.modelId}`);
} finally {
  await context?.close();
  await new Promise((resolveClose, rejectClose) => {
    if (!server) {
      resolveClose();
      return;
    }
    server.httpServer.close((error) =>
      error ? rejectClose(error) : resolveClose(),
    );
  });
  await unlink(probeOutput).catch((error) => {
    if (error.code !== "ENOENT") throw error;
  });
}
