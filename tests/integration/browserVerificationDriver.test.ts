// ai-generated: Codex | human-reviewed: yes | date: 2026-07-24
import { describe, expect, it, vi } from "vitest";
import {
  REQUIRED_BROWSER_ASSERTIONS,
  VERIFICATION_DEADLINES,
  assertSafeProfilePath,
  classifyInterviewQuestion,
  runBoundedInterview,
  createDialogueBudget,
  evaluateWarmReuse,
  parseVerificationArgs,
  runColdWarm,
  runFullVerification,
  runPreflight,
  runWorkerRecovery,
  selectWorkerRegistration,
  validateBrowserAssertions,
  withDeadline,
} from "../../scripts/lib/browser-verification-driver.mjs";

describe("browser verification driver", () => {
  it("accepts only the approved browser/phase matrix and explicit full opt-in", () => {
    expect(parseVerificationArgs(["--browser=chrome", "--phase=preflight"], {})).toMatchObject({
      browser: "chrome", phase: "preflight",
    });
    expect(parseVerificationArgs(["--browser=chromium", "--phase=full"], {
      READAI_RUN_REAL_MODEL: "1",
    })).toMatchObject({ browser: "chromium", phase: "full" });
    expect(() => parseVerificationArgs(["--browser=firefox", "--phase=preflight"], {})).toThrow(TypeError);
    expect(() => parseVerificationArgs(["--browser=chrome", "--phase=full"], {})).toThrow(TypeError);
    expect(() => parseVerificationArgs(["--browser=chrome", "--phase=preflight", "--extra=yes"], {}))
      .toThrow(TypeError);
  });

  it("enforces turn, repeat, correction, retry, and known-question bounds", () => {
    const budget = createDialogueBudget({ knownQuestions: ["What title?", "Which audience?"] });
    expect(budget.acceptQuestion(" What   title? ")).toBe("what title?");
    expect(budget.acceptQuestion("What title?")).toBe("what title?");
    expect(() => budget.acceptQuestion("What title?")).toThrow(RangeError);
    expect(() => budget.acceptQuestion("Unknown question")).toThrow(TypeError);
    budget.useCorrection();
    expect(() => budget.useCorrection()).toThrow(RangeError);
    budget.useRetry();
    expect(() => budget.useRetry()).toThrow(RangeError);
    expect(budget.snapshot()).toMatchObject({ maxTurns: 12, corrections: 1, retries: 1 });
  });

  it("requires complete cold accounting and both warm transfer thresholds", () => {
    expect(evaluateWarmReuse({ coldComplete: true, coldModelBytes: 1_000, warmModelBytes: 99,
      warmTransferredBytes: 64 * 1024 * 1024 - 1 })).toEqual({ pass: true });
    expect(evaluateWarmReuse({ coldComplete: true, coldModelBytes: 1_000, warmModelBytes: 100,
      warmTransferredBytes: 1 })).toMatchObject({ pass: false });
    expect(evaluateWarmReuse({ coldComplete: false, coldModelBytes: 1_000, warmModelBytes: 0,
      warmTransferredBytes: 0 })).toMatchObject({ pass: false });
  });

  it("selects exactly one active localhost worker version", () => {
    const expected = { scriptURL: "http://127.0.0.1:4173/sw-v1.js", state: "activated" };
    expect(selectWorkerRegistration([expected], expected.scriptURL)).toBe(expected);
    expect(() => selectWorkerRegistration([expected, { ...expected }], expected.scriptURL)).toThrow(TypeError);
    expect(() => selectWorkerRegistration([
      { scriptURL: "https://other.invalid/sw.js", state: "activated" },
    ], expected.scriptURL)).toThrow(TypeError);
  });

  it("validates the exact task profile path and rejects traversal", () => {
    expect(assertSafeProfilePath("/tmp/readai-slice8/run-123", "/tmp/readai-slice8", "run-123"))
      .toBe("/tmp/readai-slice8/run-123");
    expect(() => assertSafeProfilePath("/tmp/readai-slice8", "/tmp/readai-slice8", "run-123"))
      .toThrow(TypeError);
    expect(() => assertSafeProfilePath("/tmp/other/run-123", "/tmp/readai-slice8", "run-123"))
      .toThrow(TypeError);
  });

  it("requires every named browser assertion exactly once", () => {
    expect(validateBrowserAssertions(REQUIRED_BROWSER_ASSERTIONS)).toEqual({ complete: true });
    expect(() => validateBrowserAssertions(REQUIRED_BROWSER_ASSERTIONS.slice(1))).toThrow(TypeError);
    expect(() => validateBrowserAssertions([...REQUIRED_BROWSER_ASSERTIONS, REQUIRED_BROWSER_ASSERTIONS[0]]))
      .toThrow(TypeError);
  });

  it("installs observers before navigation and proves pre-consent artifact silence", async () => {
    const calls: string[] = [];
    const close = vi.fn(async () => undefined);
    const result = await runPreflight({
      createIsolatedContext: async () => ({ close }),
      createPage: async () => ({ close, navigate: async () => { calls.push("navigate"); } }),
      attachObservers: async () => { calls.push("observe"); },
      artifactRequests: () => [],
      inspectCapability: async () => ({ webGpu: false, disclosureVisible: true }),
    });

    expect(calls).toEqual(["observe", "navigate"]);
    expect(result).toMatchObject({ complete: true, modelLoaded: false, artifactRequestsBeforeConsent: 0 });
    expect(close).toHaveBeenCalled();
  });

  it("publishes the approved per-operation and global deadlines", async () => {
    expect(VERIFICATION_DEADLINES).toEqual({
      build: 300_000, preview: 30_000, launch: 60_000, navigation: 60_000,
      action: 30_000, readiness: 600_000, stabilization: 35_000,
      storage: 30_000, workerRecovery: 60_000, cleanup: 15_000, full: 1_500_000,
    });
    await expect(withDeadline(new Promise(() => undefined), "action", { action: 5 }))
      .rejects.toThrow("action timed out");
    await expect(withDeadline(Promise.resolve("ok"), "unknown", VERIFICATION_DEADLINES))
      .rejects.toThrow(TypeError);
  });

  it("uses separate cold/warm pages in one context and closes exact resources", async () => {
    const context = { id: "isolated", close: vi.fn(async () => undefined) };
    const coldPage = { id: "cold", close: vi.fn(async () => undefined), navigate: vi.fn(async () => undefined) };
    const warmPage = { id: "warm", close: vi.fn(async () => undefined), navigate: vi.fn(async () => undefined) };
    const pages = [coldPage, warmPage];
    const attachObservers = vi.fn(async () => undefined);
    const result = await runColdWarm({
      createIsolatedContext: async () => context,
      createPage: async (received: unknown) => {
        expect(received).toBe(context);
        return pages.shift();
      },
      attachObservers,
      runCold: async () => ({ complete: true, modelBytes: 1_000 }),
      runWarm: async () => ({ modelBytes: 99, transferredBytes: 1 }),
    });

    expect(result).toMatchObject({ warmReuse: { pass: true } });
    expect(attachObservers).toHaveBeenCalledTimes(2);
    expect(coldPage.close).toHaveBeenCalledOnce();
    expect(warmPage.close).toHaveBeenCalledOnce();
    expect(context.close).toHaveBeenCalledOnce();
    expect(pages).toHaveLength(0);
  });

  it("runs worker recovery, privacy inspection, and named assertions before context cleanup", async () => {
    const order: string[] = [];
    const context = { close: vi.fn(async () => { order.push("context-close"); }) };
    const makePage = (id: string) => ({
      id,
      close: vi.fn(async () => { order.push(`${id}-close`); }),
      navigate: vi.fn(async () => undefined),
    });
    const pages = [makePage("cold"), makePage("warm")];
    const result = await runFullVerification({
      createIsolatedContext: async () => context,
      createPage: async () => pages.shift(),
      attachObservers: async () => undefined,
      runCold: async () => ({ complete: true, modelBytes: 1_000 }),
      runWarm: async () => ({ modelBytes: 99, transferredBytes: 1 }),
      workerRecovery: {
        listRegistrations: async () => [{ scriptURL: "http://127.0.0.1:4173/sw.js", state: "activated" }],
        stop: async () => { order.push("stop"); },
        proveStopped: async () => true,
        trigger: async () => ({ recovered: true, recoverable: false }),
      },
      expectedWorkerScriptUrl: "http://127.0.0.1:4173/sw.js",
      inspectStorage: async () => ({ complete: true, leakDetected: false }),
      runAssertions: async () => REQUIRED_BROWSER_ASSERTIONS,
      afterWarm: async () => { order.push("after-warm"); },
    });

    expect(result).toMatchObject({
      warmReuse: { pass: true },
      workerRecovery: { pass: true },
      privacy: { complete: true, leakDetected: false },
      assertions: { complete: true },
    });
    expect(result.complete).toBe(true);
    expect(order.indexOf("after-warm")).toBeLessThan(order.indexOf("context-close"));
  });

  it("never reports full completion when a mandatory proof is incomplete or leaking", async () => {
    const page = { close: vi.fn(async () => undefined), navigate: vi.fn(async () => undefined) };
    const result = await runFullVerification({
      createIsolatedContext: async () => ({ close: vi.fn(async () => undefined) }),
      createPage: async () => page,
      attachObservers: async () => undefined,
      runCold: async () => ({ complete: true, modelBytes: 1_000 }),
      runWarm: async () => ({ modelBytes: 99, transferredBytes: 1 }),
      workerRecovery: {
        listRegistrations: async () => [{ scriptURL: "http://127.0.0.1:4173/sw.js", state: "activated" }],
        stop: async () => undefined, proveStopped: async () => true,
        trigger: async () => ({ recovered: true, recoverable: false }),
      },
      expectedWorkerScriptUrl: "http://127.0.0.1:4173/sw.js",
      inspectStorage: async () => ({ complete: true, leakDetected: true }),
      runAssertions: async () => REQUIRED_BROWSER_ASSERTIONS,
    });

    expect(result.complete).toBe(false);
  });

  it("classifies only the approved Italian interview question fields", () => {
    expect(classifyInterviewQuestion("Qual è il titolo dell'evento?" )).toBe("title");
    expect(classifyInterviewQuestion("In quale data si svolge?" )).toBe("date");
    expect(classifyInterviewQuestion("Dove avrà luogo?" )).toBe("location");
    expect(classifyInterviewQuestion("Chi parteciperà?" )).toBe("participants");
    expect(classifyInterviewQuestion("Descrivi l'evento" )).toBe("description");
    expect(classifyInterviewQuestion("Come si chiama l'evento?" )).toBe("title");
    expect(classifyInterviewQuestion("In quale sede si terrà?" )).toBe("location");
    expect(classifyInterviewQuestion("Quali sono i partecipanti?" )).toBe("participants");
    expect(classifyInterviewQuestion("Di cosa tratta l'evento?" )).toBe("description");
    expect(() => classifyInterviewQuestion("Raccontami qualcosa di diverso" )).toThrow(TypeError);
  });

  it("answers only classified questions and never submits unknown prompts", async () => {
    const submitted: string[] = [];
    const questions = [
      "Qual è il titolo dell'evento?",
      "In quale data si svolge?",
      "Dove avrà luogo?",
    ];
    const result = await runBoundedInterview({
      readQuestion: async () => questions.shift() ?? null,
      submitAnswer: async (answer: string) => { submitted.push(answer); },
      isReview: async () => questions.length === 0,
      confirm: async () => undefined,
    });

    expect(result).toMatchObject({ complete: true, turns: 3 });
    expect(submitted).toEqual(["Evento READAI", "2026-12-31", "Roma"]);
  });

  it("fails before submission on an unknown or exhausted question", async () => {
    const submitAnswer = vi.fn(async () => undefined);
    await expect(runBoundedInterview({
      readQuestion: async () => "Raccontami qualcosa di diverso",
      submitAnswer,
      isReview: async () => false,
      confirm: async () => undefined,
    })).rejects.toThrow(TypeError);
    expect(submitAnswer).not.toHaveBeenCalled();
  });

  it("cleans the cold page and context after a representative failure", async () => {
    const context = { close: vi.fn(async () => undefined) };
    const page = { close: vi.fn(async () => undefined), navigate: vi.fn(async () => undefined) };
    await expect(runColdWarm({
      createIsolatedContext: async () => context,
      createPage: async () => page,
      attachObservers: async () => undefined,
      runCold: async () => { throw new Error("cold failed"); },
      runWarm: async () => ({ modelBytes: 0, transferredBytes: 0 }),
    })).rejects.toThrow("cold failed");

    expect(page.close).toHaveBeenCalledOnce();
    expect(context.close).toHaveBeenCalledOnce();
  });

  it("proves exact worker stop and permits only one explicit recovery retry", async () => {
    const registration = { scriptURL: "http://127.0.0.1:4173/sw-v1.js", state: "activated" };
    const trigger = vi.fn()
      .mockResolvedValueOnce({ recovered: false, recoverable: true })
      .mockResolvedValueOnce({ recovered: true, recoverable: false });
    const result = await runWorkerRecovery({
      listRegistrations: async () => [registration],
      stop: async (received: unknown) => { expect(received).toBe(registration); },
      proveStopped: async () => true,
      trigger,
    }, registration.scriptURL);

    expect(result).toEqual({ pass: true, retries: 1 });
    expect(trigger).toHaveBeenCalledTimes(2);
  });
});
