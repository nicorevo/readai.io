// ai-generated: Codex | human-reviewed: yes | date: 2026-07-24
import path from "node:path";

const BROWSERS = new Set(["chrome", "chromium"]);
const PHASES = new Set(["preflight", "full"]);
const MAX_TURNS = 12;
const MAX_REPEAT = 2;
const MAX_WARM_TRANSFER = 64 * 1024 * 1024;

export const VERIFICATION_DEADLINES = Object.freeze({
  build: 300_000,
  preview: 30_000,
  launch: 60_000,
  navigation: 60_000,
  action: 30_000,
  readiness: 600_000,
  stabilization: 35_000,
  storage: 30_000,
  workerRecovery: 60_000,
  cleanup: 15_000,
  full: 1_500_000,
});

export async function withDeadline(operation, name, deadlines = VERIFICATION_DEADLINES) {
  const milliseconds = deadlines?.[name];
  if (!Number.isSafeInteger(milliseconds) || milliseconds <= 0) {
    throw new TypeError("Unknown verification deadline");
  }
  const controller = new AbortController();
  let timer;
  const value = typeof operation === "function" ? operation(controller.signal) : operation;
  try {
    return await Promise.race([
      Promise.resolve(value),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error(`${name} timed out`));
        }, milliseconds);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export const REQUIRED_BROWSER_ASSERTIONS = Object.freeze([
  "keyboard-focus", "focus-trap", "focus-return", "escape",
  "live-semantics", "busy-semantics", "error-semantics", "review-semantics",
  "layout-320", "layout-desktop", "light-mode", "dark-mode", "reduced-motion",
  "reader-actions", "preview", "index", "font", "theme", "file", "drop",
  "confirm", "cancel", "fresh-state-after-reload",
]);
const ASSERTIONS = new Set(REQUIRED_BROWSER_ASSERTIONS);

export function parseVerificationArgs(argv, env) {
  if (!Array.isArray(argv) || argv.length !== 2) throw new TypeError("Expected browser and phase flags");
  const parsed = new Map();
  for (const argument of argv) {
    const match = /^--(browser|phase)=([^=]+)$/.exec(argument);
    if (!match || parsed.has(match[1])) throw new TypeError("Invalid verification flag");
    parsed.set(match[1], match[2]);
  }
  const browser = parsed.get("browser");
  const phase = parsed.get("phase");
  if (!BROWSERS.has(browser) || !PHASES.has(phase)) throw new TypeError("Unsupported verification matrix entry");
  if (phase === "full" && env?.READAI_RUN_REAL_MODEL !== "1") {
    throw new TypeError("Full verification requires explicit real-model opt-in");
  }
  return Object.freeze({ browser, phase });
}

const normalizeQuestion = (value) => {
  if (typeof value !== "string") throw new TypeError("Invalid question");
  const normalized = value.trim().replace(/\s+/g, " ").toLowerCase();
  if (!normalized) throw new TypeError("Invalid question");
  return normalized;
};

export function classifyInterviewQuestion(question) {
  const normalized = normalizeQuestion(question)
    .normalize("NFD").replace(/\p{Diacritic}/gu, "");
  const matches = [
    ["title", /\btitol|\bnome\b|\bchiama\b/],
    ["date", /\bdat|\bquando\b|\bgiorn|svolg/],
    ["location", /\bdove\b|\bluogo|\bsede|terr[aà]/],
    ["participants", /\bchi\b|partecip|invit/],
    ["description", /descriv|descrizione|tratta|scopo|obiettiv/],
  ].filter(([, pattern]) => pattern.test(normalized)).map(([field]) => field);
  if (matches.length !== 1) throw new TypeError("Unknown or ambiguous interview question");
  return matches[0];
}

const INTERVIEW_ANSWERS = Object.freeze({
  title: "Evento READAI",
  date: "2026-12-31",
  location: "Roma",
  participants: "Ada Lovelace",
  description: "Evento sintetico di verifica.",
});

export async function runBoundedInterview(adapter) {
  const repetitions = new Map();
  let turns = 0;
  while (turns < MAX_TURNS) {
    const question = await withDeadline(() => adapter.readQuestion(), "action");
    if (typeof question !== "string" || !question.trim()) {
      throw new TypeError("Missing interview question");
    }
    const normalized = question.trim().replace(/\s+/g, " ").toLowerCase();
    const field = classifyInterviewQuestion(question);
    const repeated = (repetitions.get(normalized) ?? 0) + 1;
    if (repeated > MAX_REPEAT) throw new RangeError("Question repetition budget exhausted");
    repetitions.set(normalized, repeated);
    turns += 1;
    await withDeadline(() => adapter.submitAnswer(INTERVIEW_ANSWERS[field]), "action");
    if (await withDeadline(() => adapter.isReview(), "stabilization")) {
      await withDeadline(() => adapter.confirm(), "action");
      return Object.freeze({ complete: true, turns });
    }
  }
  throw new RangeError("Dialogue turn budget exhausted");
}

export function createDialogueBudget({ knownQuestions }) {
  const known = new Set();
  for (const question of knownQuestions ?? []) {
    const normalized = normalizeQuestion(question);
    if (known.has(normalized)) throw new TypeError("Ambiguous known question");
    known.add(normalized);
  }
  if (known.size === 0) throw new TypeError("Known questions are required");
  const repetitions = new Map();
  let turns = 0;
  let corrections = 0;
  let retries = 0;
  return Object.freeze({
    acceptQuestion(question) {
      const normalized = normalizeQuestion(question);
      if (!known.has(normalized)) throw new TypeError("Unknown question");
      const repeated = (repetitions.get(normalized) ?? 0) + 1;
      if (turns >= MAX_TURNS || repeated > MAX_REPEAT) throw new RangeError("Dialogue budget exhausted");
      turns += 1;
      repetitions.set(normalized, repeated);
      return normalized;
    },
    useCorrection() {
      if (corrections >= 1) throw new RangeError("Correction budget exhausted");
      corrections += 1;
    },
    useRetry() {
      if (retries >= 1) throw new RangeError("Retry budget exhausted");
      retries += 1;
    },
    snapshot: () => Object.freeze({ maxTurns: MAX_TURNS, turns, corrections, retries }),
  });
}

export function evaluateWarmReuse(input) {
  const values = [input?.coldModelBytes, input?.warmModelBytes, input?.warmTransferredBytes];
  const valid = input?.coldComplete === true && values.every(
    (value) => Number.isSafeInteger(value) && value >= 0,
  ) && input.coldModelBytes > 0;
  const pass = valid && input.warmModelBytes < input.coldModelBytes * 0.1 &&
    input.warmTransferredBytes < MAX_WARM_TRANSFER;
  return Object.freeze({ pass });
}

export function selectWorkerRegistration(registrations, expectedScriptUrl) {
  let expected;
  try { expected = new URL(expectedScriptUrl); } catch { throw new TypeError("Invalid worker URL"); }
  if (!(["127.0.0.1", "localhost"].includes(expected.hostname)) || expected.protocol !== "http:") {
    throw new TypeError("Worker must belong to localhost");
  }
  const matches = (registrations ?? []).filter((registration) =>
    registration?.scriptURL === expected.href && registration.state === "activated");
  if (matches.length !== 1) throw new TypeError("Worker target is missing or ambiguous");
  return matches[0];
}

export function assertSafeProfilePath(profilePath, taskRoot, taskId) {
  if (typeof taskId !== "string" || !/^run-[a-z0-9-]+$/.test(taskId)) {
    throw new TypeError("Invalid profile task id");
  }
  const root = path.resolve(taskRoot);
  const expected = path.join(root, taskId);
  const target = path.resolve(profilePath);
  if (target !== expected || target === root || path.dirname(target) !== root) {
    throw new TypeError("Unsafe profile path");
  }
  return target;
}

export function validateBrowserAssertions(values) {
  if (!Array.isArray(values) || values.length !== REQUIRED_BROWSER_ASSERTIONS.length ||
      new Set(values).size !== values.length || values.some((value) => !ASSERTIONS.has(value))) {
    throw new TypeError("Incomplete browser assertion matrix");
  }
  return Object.freeze({ complete: true });
}

export async function runPreflight(adapter) {
  let context;
  let page;
  try {
    context = await adapter.createIsolatedContext();
    page = await adapter.createPage(context);
    await adapter.attachObservers(page);
    await page.navigate();
    const capability = await adapter.inspectCapability(page);
    const artifactRequests = adapter.artifactRequests();
    const artifactRequestsBeforeConsent = Array.isArray(artifactRequests)
      ? artifactRequests.length
      : Number.MAX_SAFE_INTEGER;
    return Object.freeze({
      complete: artifactRequestsBeforeConsent === 0 && capability?.disclosureVisible === true,
      modelLoaded: false,
      artifactRequestsBeforeConsent,
      capability: Object.freeze({
        webGpu: capability?.webGpu === true,
        disclosureVisible: capability?.disclosureVisible === true,
      }),
    });
  } finally {
    try { await page?.close(); } finally { await context?.close(); }
  }
}

export async function runColdWarm(adapter) {
  return withDeadline(async (signal) => {
    let context;
    let coldPage;
    let warmPage;
    try {
      context = await withDeadline(() => adapter.createIsolatedContext(signal), "launch");
      coldPage = await withDeadline(() => adapter.createPage(context, signal), "action");
      await withDeadline(() => adapter.attachObservers(coldPage, signal), "action");
      await withDeadline(() => coldPage.navigate(signal), "navigation");
      const cold = await withDeadline(() => adapter.runCold(coldPage, signal), "readiness");
      await withDeadline(() => coldPage.close(), "cleanup");
      coldPage = undefined;

      warmPage = await withDeadline(() => adapter.createPage(context, signal), "action");
      await withDeadline(() => adapter.attachObservers(warmPage, signal), "action");
      await withDeadline(() => warmPage.navigate(signal), "navigation");
      const warm = await withDeadline(() => adapter.runWarm(warmPage, signal), "stabilization");
      const warmReuse = evaluateWarmReuse({
        coldComplete: cold?.complete,
        coldModelBytes: cold?.modelBytes,
        warmModelBytes: warm?.modelBytes,
        warmTransferredBytes: warm?.transferredBytes,
      });
      const postWarm = adapter.afterWarm
        ? await adapter.afterWarm({ context, coldPage, warmPage, cold, warm, signal })
        : undefined;
      return Object.freeze({
        cold: Object.freeze({ complete: cold?.complete === true, modelBytes: cold?.modelBytes ?? 0 }),
        warm: Object.freeze({ modelBytes: warm?.modelBytes ?? 0, transferredBytes: warm?.transferredBytes ?? 0 }),
        warmReuse,
        ...(postWarm ? { postWarm } : {}),
      });
    } finally {
      try {
        if (coldPage) await withDeadline(() => coldPage.close(), "cleanup");
      } finally {
        try {
          if (warmPage) await withDeadline(() => warmPage.close(), "cleanup");
        } finally {
          if (context) await withDeadline(() => context.close(), "cleanup");
        }
      }
    }
  }, "full");
}

export async function runFullVerification(adapter) {
  const userAfterWarm = adapter.afterWarm;
  const result = await runColdWarm({
    ...adapter,
    afterWarm: async (context) => {
      const userResult = userAfterWarm ? await userAfterWarm(context) : undefined;
      let workerRecovery = Object.freeze({ pass: false, retries: 0 });
      if (adapter.workerRecovery) {
        try {
          workerRecovery = await runWorkerRecovery(
            adapter.workerRecovery,
            typeof adapter.expectedWorkerScriptUrl === "function"
              ? await adapter.expectedWorkerScriptUrl()
              : adapter.expectedWorkerScriptUrl,
          );
        } catch {
          workerRecovery = Object.freeze({ pass: false, retries: 0 });
        }
      }
      const privacy = adapter.inspectStorage
        ? await withDeadline(() => adapter.inspectStorage(context.context, context.signal), "storage")
        : Object.freeze({ complete: false, leakDetected: false });
      const assertions = adapter.runAssertions
        ? validateBrowserAssertions(await withDeadline(
          () => adapter.runAssertions(context.warmPage, context.signal), "stabilization",
        ))
        : Object.freeze({ complete: false });
      return Object.freeze({
        ...(userResult ? { userResult } : {}),
        workerRecovery, privacy, assertions,
      });
    },
  });
  const postWarm = result.postWarm ?? {};
  const workerRecovery = postWarm.workerRecovery;
  const privacy = postWarm.privacy;
  const assertions = postWarm.assertions;
  const complete = result.warmReuse?.pass === true &&
    workerRecovery?.pass === true && privacy?.complete === true && privacy?.leakDetected !== true &&
    assertions?.complete === true;
  return Object.freeze({
    ...result,
    complete,
    ...(workerRecovery ? { workerRecovery } : {}),
    ...(privacy ? { privacy } : {}),
    ...(assertions ? { assertions } : {}),
  });
}

export async function runWorkerRecovery(adapter, expectedScriptUrl) {
  return withDeadline(async (signal) => {
    const registrations = await adapter.listRegistrations(signal);
    const registration = selectWorkerRegistration(registrations, expectedScriptUrl);
    await adapter.stop(registration, signal);
    if (await adapter.proveStopped(registration, signal) !== true) {
      return Object.freeze({ pass: false, retries: 0 });
    }
    const first = await adapter.trigger(signal);
    if (first?.recovered === true) return Object.freeze({ pass: true, retries: 0 });
    if (first?.recoverable !== true) return Object.freeze({ pass: false, retries: 0 });
    const retry = await adapter.trigger(signal);
    return Object.freeze({ pass: retry?.recovered === true, retries: 1 });
  }, "workerRecovery");
}
