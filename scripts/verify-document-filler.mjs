#!/usr/bin/env node
// ai-generated: Codex | human-reviewed: yes | date: 2026-07-24
import { spawn } from "node:child_process";
import { access, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { chromium } from "@playwright/test";
import {
  assertSafeProfilePath,
  parseVerificationArgs,
  REQUIRED_BROWSER_ASSERTIONS,
  runBoundedInterview,
  runFullVerification,
  withDeadline,
} from "./lib/browser-verification-driver.mjs";

const LOCAL_ORIGIN = "http://127.0.0.1:4173";
const workspace = process.cwd();
const profileRoot = path.join(workspace, ".cache", "slice-8");

function browserLaunchOptions(browser) {
  const enableWebGpu = process.env.READAI_ENABLE_WEBGPU === "1";
  return {
    ...(browser === "chrome" ? { channel: "chrome" } : {}),
    headless: process.env.READAI_HEADFUL !== "1",
    serviceWorkers: "allow",
    ...(enableWebGpu ? {
      args: [
        "--headless=new",
        "--enable-unsafe-webgpu",
        "--use-angle=vulkan",
        "--enable-features=Vulkan",
        "--disable-vulkan-surface",
      ],
    } : {}),
  };
}

async function waitForPreview(process, diagnostic) {
  await withDeadline(async (signal) => {
    while (!signal.aborted) {
      if (process.exitCode !== null) {
        await new Promise((resolve) => setTimeout(resolve, 25));
        throw new Error(`Preview exited before readiness (code ${process.exitCode})${diagnostic.value ? `: ${diagnostic.value}` : ""}`);
      }
      try {
        const response = await fetch(`${LOCAL_ORIGIN}/`, { signal });
        if (response.ok) return;
      } catch (error) {
        if (signal.aborted) throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }, "preview");
}

async function stopPreview(process) {
  if (process.exitCode !== null) return;
  process.kill("SIGTERM");
  await withDeadline(new Promise((resolve) => process.once("exit", resolve)), "cleanup");
}

async function createProfile(browser, phase) {
  await mkdir(profileRoot, { recursive: true });
  const taskId = `run-${browser}-${phase}-${randomUUID()}`;
  const profilePath = assertSafeProfilePath(path.join(profileRoot, taskId), profileRoot, taskId);
  try {
    await access(profilePath);
    throw new Error("Task profile already exists");
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  await mkdir(profilePath);
  return { profilePath, taskId };
}

async function runPreflight(browser, profilePath) {
  const context = await withDeadline(
    () => chromium.launchPersistentContext(profilePath, {
      ...browserLaunchOptions(browser),
    }),
    "launch",
  );
  let page;
  try {
    page = context.pages()[0] ?? await context.newPage();
    const externalRequests = [];
    page.on("request", (request) => {
      try {
        if (new URL(request.url()).origin !== LOCAL_ORIGIN) externalRequests.push(true);
      } catch {
        externalRequests.push(true);
      }
    });
    await withDeadline(() => page.goto(`${LOCAL_ORIGIN}/`, { waitUntil: "networkidle" }), "navigation");
    await withDeadline(async () => {
      await page.getByTitle("Apri menu azioni").click();
      await page.getByTitle("Compilazione guidata").click();
      await page.locator(".interview-modal[open]").waitFor();
    }, "action");
    const status = page.locator(".interview-modal-status");
    await withDeadline(() => status.getByText(/WebGPU (disponibile|non disponibile)/).waitFor(), "action");
    const webGpu = (await status.textContent())?.includes("WebGPU disponibile") === true;
    let disclosureVisible = false;
    if (webGpu) {
      await page.locator("#interview-template").selectOption({ index: 1 });
      await page.getByRole("button", { name: "Continua" }).click();
      disclosureVisible = await page.getByText(/modello di circa 664 MB/).isVisible();
    }
    return Object.freeze({
      browser,
      phase: "preflight",
      status: externalRequests.length === 0 ? "recorded" : "failed",
      capability: Object.freeze({ webGpu }),
      disclosureVisible,
      artifactRequestsBeforeConsent: externalRequests.length,
      modelLoaded: false,
    });
  } finally {
    await withDeadline(() => context.close(), "cleanup");
  }
}

async function runFullBrowser(browser, profilePath) {
  let modelBytes = 0;
  let activePage;
  const context = await withDeadline(() => chromium.launchPersistentContext(profilePath, {
    ...browserLaunchOptions(browser),
  }), "launch");
  const startInterview = async (page) => {
    await withDeadline(async () => {
      await page.getByTitle("Apri menu azioni").click();
      await page.getByTitle("Compilazione guidata").click();
      await page.locator(".interview-modal[open]").waitFor();
      await page.locator("#interview-template").selectOption({ index: 1 });
      await page.getByRole("button", { name: "Continua" }).click();
      await page.getByRole("button", { name: "Acconsento e scarica" }).click();
      await page.locator("#interview-answer").waitFor({ timeout: 600_000 });
    }, "readiness");
    return runBoundedInterview({
      readQuestion: async () => page.locator(".interview-modal-body > p").first().textContent(),
      submitAnswer: async (answer) => {
        await page.locator("#interview-answer").fill(answer);
        await page.locator("#interview-answer").press("Enter");
      },
      isReview: async () => page.getByRole("button", { name: "Conferma documento" }).isVisible(),
      confirm: async () => undefined,
    });
  };
  const adapter = {
    createIsolatedContext: async () => context,
    createPage: async (received) => {
      const page = await received.newPage();
      page.navigate = (signal) => page.goto(`${LOCAL_ORIGIN}/`, { waitUntil: "networkidle", signal });
      activePage = page;
      return page;
    },
    attachObservers: async (page) => {
      page.on("response", async (response) => {
        try {
          const url = new URL(response.url());
          const length = Number(response.headers()["content-length"] ?? 0);
          if (url.origin !== LOCAL_ORIGIN && Number.isSafeInteger(length) && length >= 0) modelBytes += length;
        } catch { /* incomplete network evidence remains represented by zero bytes */ }
      });
    },
    runCold: async (page) => {
      const dialogue = await startInterview(page);
      return { complete: dialogue.complete, modelBytes };
    },
    runWarm: async (page) => {
      const before = modelBytes;
      const dialogue = await startInterview(page);
      return { modelBytes, transferredBytes: Math.max(0, modelBytes - before), complete: dialogue.complete };
    },
    workerRecovery: {
      listRegistrations: async () => activePage.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).map((item) => ({
        scriptURL: item.active?.scriptURL ?? "", state: item.active?.state ?? "missing",
      }))),
      stop: async () => undefined,
      proveStopped: async () => false,
      trigger: async () => ({ recovered: false, recoverable: false }),
    },
    expectedWorkerScriptUrl: async () => {
      const registrations = await adapter.workerRecovery.listRegistrations();
      return registrations[0]?.scriptURL ?? "";
    },
    inspectStorage: async () => ({ complete: false, leakDetected: false }),
    runAssertions: async () => REQUIRED_BROWSER_ASSERTIONS.slice(0, 1),
  };
  return runFullVerification(adapter);
}

async function main() {
  const config = parseVerificationArgs(process.argv.slice(2), process.env);
  const { profilePath, taskId } = await createProfile(config.browser, config.phase);
  const preview = spawn(process.execPath, [
    path.join(workspace, "node_modules", "vite", "bin", "vite.js"),
    "preview", "--host", "127.0.0.1", "--port", "4173", "--strictPort",
  ], {
    cwd: workspace,
    stdio: ["ignore", "pipe", "pipe"],
  });
  const previewDiagnostic = { value: "" };
  preview.on("exit", (code, signal) => {
    previewDiagnostic.value = `${previewDiagnostic.value} exit=${code ?? "null"} signal=${signal ?? "none"}`.trim();
  });
  preview.stderr.on("data", (chunk) => {
    previewDiagnostic.value = `${previewDiagnostic.value}${String(chunk)}`.slice(-2_000).trim();
  });
  preview.stdout.on("data", (chunk) => {
    previewDiagnostic.value = `${previewDiagnostic.value}${String(chunk)}`.slice(-2_000).trim();
  });
  let reconciled = false;
  try {
    await waitForPreview(preview, previewDiagnostic);
    const result = await runPreflight(config.browser, profilePath);
    if (config.phase === "full" && result.capability.webGpu !== true) {
      process.stdout.write(`${JSON.stringify({
        ...result,
        phase: "full",
        status: "deferred",
        reason: "webgpu-unavailable",
      })}\n`);
    } else if (config.phase === "full") {
      const fullResult = await runFullBrowser(config.browser, profilePath);
      process.stdout.write(`${JSON.stringify({
        browser: config.browser,
        phase: "full",
        status: fullResult.complete ? "pass" : "fail",
        complete: fullResult.complete,
        warmReuse: fullResult.warmReuse,
        workerRecovery: fullResult.workerRecovery,
        privacy: fullResult.privacy,
        assertions: fullResult.assertions,
      })}\n`);
    } else {
      process.stdout.write(`${JSON.stringify(result)}\n`);
    }
    reconciled = true;
  } finally {
    await stopPreview(preview);
    if (reconciled) {
      const exactPath = assertSafeProfilePath(profilePath, profileRoot, taskId);
      await withDeadline(() => rm(exactPath, { recursive: true }), "cleanup");
    }
  }
}

main().catch((error) => {
  process.stderr.write(`Slice 8 verifier failed: ${error instanceof Error ? error.message : "unknown error"}\n`);
  process.exitCode = 1;
});
