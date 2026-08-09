// ai-generated: Codex | human-reviewed: yes | date: 2026-07-24
import { describe, expect, it } from "vitest";
import { createBrowserStorageInspector } from "../../scripts/lib/browser-storage-inspector.mjs";

const canary = "READAI_S8_storage_canary";

async function* entries(values: unknown[]) {
  for (const value of values) yield value;
}

function completeAdapter(overrides: Record<string, unknown[]> = {}) {
  const surfaces = {
    localStorage: [], sessionStorage: [], cookies: [], indexedDb: [], caches: [],
    serviceWorkers: [], urls: [], history: [], clipboard: [], downloads: [], fileChoosers: [],
    ...overrides,
  };
  return Object.fromEntries(Object.entries(surfaces).map(([name, values]) => [
    name, () => entries(values),
  ]));
}

function setup() {
  return createBrowserStorageInspector({
    origin: "http://127.0.0.1:4173",
    approvedCaches: [{
      name: "webllm/model", keys: ["https://models.example.test/model.bin"],
    }],
    approvedIndexedDb: [{ database: "webllm", stores: ["models"] }],
    canaries: [canary],
    limits: { records: 32, bytes: 4_096, depth: 8, milliseconds: 1_000 },
    now: () => 0,
  });
}

describe("browser storage inspector", () => {
  it("inspects every named lifecycle without serializing values", async () => {
    const inspector = setup();
    await inspector.inspectLifecycle("confirm", completeAdapter({
      localStorage: [["draft", canary]],
    }));
    await inspector.inspectLifecycle("cancel", completeAdapter());
    await inspector.inspectLifecycle("reload", completeAdapter());

    const evidence = inspector.snapshot();
    expect(evidence).toMatchObject({
      complete: true,
      leakDetected: true,
      lifecycles: {
        confirm: {
          complete: true,
          leakDetected: true,
          leaks: { localStorage: true, cookies: false },
          surfaceCompleteness: { localStorage: true, cookies: true },
        },
        cancel: { complete: true, leakDetected: false },
        reload: { complete: true, leakDetected: false },
      },
    });
    expect(JSON.stringify(evidence)).not.toContain(canary);
    expect(JSON.stringify(evidence)).not.toContain("draft");
  });

  it("fails closed on unknown cache ownership without reading bodies", async () => {
    const inspector = setup();
    const adapter = completeAdapter({
      caches: [{ cacheName: "unknown", url: "https://other.invalid/model.bin" }],
    });

    await inspector.inspectLifecycle("confirm", adapter);

    expect(inspector.snapshot()).toMatchObject({
      complete: false,
      unknownCacheOwnership: true,
    });
    expect(adapter).not.toHaveProperty("cacheBodies");
  });

  it("accepts only exact cache keys and IndexedDB database/store ownership", async () => {
    const inspector = setup();
    await inspector.inspectLifecycle("confirm", completeAdapter({
      caches: [{ cacheName: "webllm/model", url: "http://127.0.0.1:4173/not-approved.bin" }],
      indexedDb: [{ database: "unknown", store: "secrets", value: "safe" }],
    }));

    expect(inspector.snapshot()).toMatchObject({
      complete: false,
      unknownCacheOwnership: true,
      unknownIndexedDbOwnership: true,
    });
  });

  it("accepts exact public artifact cache keys and local service-worker registrations", async () => {
    const inspector = setup();
    await inspector.inspectLifecycle("confirm", completeAdapter({
      caches: [{ cacheName: "webllm/model", url: "https://models.example.test/model.bin" }],
      serviceWorkers: [{
        scriptUrl: "http://127.0.0.1:4173/sw.js",
        scope: "http://127.0.0.1:4173/",
      }],
    }));

    expect(inspector.snapshot().lifecycles.confirm).toMatchObject({ complete: true });
  });

  it("bounds cyclic IndexedDB values and fails on getters, blobs, and exhaustion", async () => {
    const cycle: Record<string, unknown> = {};
    cycle.self = cycle;
    const hostile = Object.defineProperty({}, "secret", { get: () => canary, enumerable: true });
    const inspector = setup();

    await inspector.inspectLifecycle("confirm", completeAdapter({
      indexedDb: [cycle, hostile, new Blob([canary]), ...Array.from({ length: 40 }, (_, id) => ({ id }))]
        .map((value) => ({ database: "webllm", store: "models", value })),
    }));

    expect(inspector.snapshot()).toMatchObject({
      complete: false,
      truncated: true,
      lifecycles: { confirm: { complete: false } },
    });
  });

  it("scans structured-clone binary and collection values", async () => {
    const inspector = setup();
    const binary = new TextEncoder().encode(canary);
    await inspector.inspectLifecycle("confirm", completeAdapter({
      indexedDb: [{
        database: "webllm", store: "models",
        value: new Map([["payload", new Set([binary, binary.buffer])]]),
      }],
    }));

    expect(inspector.snapshot()).toMatchObject({ leakDetected: true });
  });

  it("does not allow lifecycle evidence to be overwritten", async () => {
    const inspector = setup();
    await inspector.inspectLifecycle("confirm", completeAdapter({
      localStorage: [["draft", canary]],
    }));

    await expect(inspector.inspectLifecycle("confirm", completeAdapter())).rejects.toThrow(TypeError);
    expect(inspector.snapshot().lifecycles.confirm).toMatchObject({ leakDetected: true });
  });

  it("rejects missing surfaces, unknown lifecycle names, and adapter failures", async () => {
    const inspector = setup();
    const adapter = completeAdapter();
    delete (adapter as Record<string, unknown>).cookies;

    await expect(inspector.inspectLifecycle("unknown", adapter)).rejects.toThrow(TypeError);
    await inspector.inspectLifecycle("confirm", adapter);

    expect(inspector.snapshot()).toMatchObject({
      complete: false,
      lifecycles: { confirm: { surfaceCompleteness: { cookies: false } } },
    });
  });

  it("terminates a storage iterator that exceeds its deadline", async () => {
    const inspector = createBrowserStorageInspector({
      origin: "http://127.0.0.1:4173",
      approvedCaches: [],
      approvedIndexedDb: [],
      canaries: [canary],
      limits: { records: 32, bytes: 4_096, depth: 8, milliseconds: 5 },
      now: Date.now,
    });
    const adapter = completeAdapter();
    adapter.indexedDb = () => ({
      [Symbol.asyncIterator]: () => ({ next: () => new Promise(() => undefined) }),
    });

    await inspector.inspectLifecycle("confirm", adapter);

    expect(inspector.snapshot()).toMatchObject({
      complete: false, truncated: true,
      lifecycles: { confirm: { complete: false } },
    });
  });
});
