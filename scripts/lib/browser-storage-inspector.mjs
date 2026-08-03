// ai-generated: Codex | human-reviewed: yes | date: 2026-07-24
import { canaryEncodings } from "./release-verification.mjs";

const LIFECYCLES = Object.freeze(["confirm", "cancel", "reload"]);
const SURFACES = Object.freeze([
  "localStorage", "sessionStorage", "cookies", "indexedDb", "caches",
  "serviceWorkers", "urls", "history", "clipboard", "downloads", "fileChoosers",
]);

export function createBrowserStorageInspector(options) {
  const { origin, approvedCaches, approvedIndexedDb, canaries, limits, now } = options;
  if (typeof now !== "function" || !["records", "bytes", "depth", "milliseconds"].every(
    (name) => Number.isSafeInteger(limits?.[name]) && limits[name] > 0,
  )) throw new TypeError("Invalid storage inspection limits");
  const originUrl = new URL(origin);
  const needles = canaries.flatMap(canaryEncodings);
  const approvedCacheKeys = new Map(approvedCaches.map(({ name, keys }) => [
    name, new Set(keys.map((key) => new URL(key).href)),
  ]));
  const approvedStores = new Map(approvedIndexedDb.map(({ database, stores }) => [
    database, new Set(stores),
  ]));
  const results = new Map();
  let leakDetected = false;
  let truncated = false;
  let unknownCacheOwnership = false;
  let unknownIndexedDbOwnership = false;

  const inspectLifecycle = async (lifecycle, adapter) => {
    if (!LIFECYCLES.includes(lifecycle)) throw new TypeError("Unknown storage lifecycle");
    if (results.has(lifecycle)) throw new TypeError("Storage lifecycle already inspected");
    const counts = Object.fromEntries(SURFACES.map((surface) => [surface, 0]));
    const leaks = Object.fromEntries(SURFACES.map((surface) => [surface, false]));
    const surfaceCompleteness = Object.fromEntries(SURFACES.map((surface) => [surface, true]));
    let activeSurface;
    const state = {
      bytes: 0, complete: true, leakDetected: false, nodes: 0, records: 0,
      started: now(), seen: new WeakSet(),
    };
    const fail = () => {
      state.complete = false;
      if (activeSurface) surfaceCompleteness[activeSurface] = false;
    };
    const checkBudget = () => {
      if (state.records > limits.records || state.bytes > limits.bytes ||
          now() - state.started > limits.milliseconds) {
        truncated = true;
        fail();
        return false;
      }
      return true;
    };
    const scanString = (value) => {
      state.bytes += new TextEncoder().encode(value).byteLength;
      if (needles.some((needle) => value.includes(needle))) {
        leakDetected = true;
        state.leakDetected = true;
        if (activeSurface) leaks[activeSurface] = true;
      }
      return checkBudget();
    };
    const scanValue = async (root) => {
      const stack = [{ value: root, depth: 0 }];
      while (stack.length && checkBudget()) {
        const { value, depth } = stack.pop();
        state.nodes += 1;
        if (state.nodes > limits.records * limits.depth) { truncated = true; fail(); break; }
        if (depth > limits.depth) { truncated = true; fail(); continue; }
        if (typeof value === "string") { scanString(value); continue; }
        if (value === null || value === undefined ||
            typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") continue;
        if (value instanceof Blob) {
          state.bytes += value.size;
          if (!checkBudget()) continue;
          try { scanString(await value.text()); } catch { fail(); }
          continue;
        }
        if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) {
          const bytes = value instanceof ArrayBuffer
            ? new Uint8Array(value)
            : new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
          state.bytes += bytes.byteLength;
          if (checkBudget()) scanString(new TextDecoder().decode(bytes));
          continue;
        }
        if (value instanceof Map) {
          if (state.seen.has(value)) continue;
          state.seen.add(value);
          for (const [key, entry] of value) {
            stack.push({ value: key, depth: depth + 1 }, { value: entry, depth: depth + 1 });
          }
          continue;
        }
        if (value instanceof Set) {
          if (state.seen.has(value)) continue;
          state.seen.add(value);
          for (const entry of value) stack.push({ value: entry, depth: depth + 1 });
          continue;
        }
        if (value instanceof Date) {
          if (Number.isNaN(value.getTime())) fail(); else scanString(value.toISOString());
          continue;
        }
        if (value instanceof RegExp) { scanString(value.source); continue; }
        const prototype = Object.getPrototypeOf(value);
        if (prototype !== Object.prototype && prototype !== Array.prototype && prototype !== null) {
          fail();
          continue;
        }
        if ((typeof value !== "object" && typeof value !== "function") || state.seen.has(value)) continue;
        state.seen.add(value);
        let descriptors;
        try { descriptors = Object.getOwnPropertyDescriptors(value); } catch { fail(); continue; }
        for (const [key, descriptor] of Object.entries(descriptors)) {
          scanString(key);
          if (descriptor.get || descriptor.set) { fail(); continue; }
          stack.push({ value: descriptor.value, depth: depth + 1 });
        }
      }
    };

    for (const surface of SURFACES) {
      activeSurface = surface;
      const read = adapter?.[surface];
      if (typeof read !== "function") { fail(); continue; }
      let iterable;
      try { iterable = read(); } catch { fail(); continue; }
      try {
        const iterator = iterable?.[Symbol.asyncIterator]?.() ?? iterable?.[Symbol.iterator]?.();
        if (!iterator || typeof iterator.next !== "function") { fail(); continue; }
        while (true) {
          const remaining = limits.milliseconds - (now() - state.started);
          if (remaining <= 0) { truncated = true; fail(); break; }
          const timedOut = Symbol("storage-timeout");
          let timer;
          const next = await Promise.race([
            Promise.resolve().then(() => iterator.next()),
            new Promise((resolve) => { timer = setTimeout(() => resolve(timedOut), remaining); }),
          ]).finally(() => clearTimeout(timer));
          if (next === timedOut) {
            truncated = true;
            fail();
            try { iterator.return?.(); } catch { /* fail state already recorded */ }
            break;
          }
          if (!next || next.done === true) break;
          const value = next.value;
          state.records += 1;
          if (!checkBudget()) break;
          counts[surface] += 1;
          if (surface === "caches") {
            const cacheName = value?.cacheName;
            let cacheUrl;
            try { cacheUrl = new URL(value?.url); } catch { cacheUrl = undefined; }
            if (!cacheUrl || !approvedCacheKeys.get(cacheName)?.has(cacheUrl.href)) {
              unknownCacheOwnership = true;
              fail();
            }
          }
          if (surface === "indexedDb" &&
              !approvedStores.get(value?.database)?.has(value?.store)) {
            unknownIndexedDbOwnership = true;
            fail();
          }
          if (surface === "serviceWorkers") {
            try {
              if (new URL(value?.scriptUrl).origin !== originUrl.origin ||
                  new URL(value?.scope).origin !== originUrl.origin) fail();
            } catch { fail(); }
          }
          await scanValue(value);
        }
      } catch {
        fail();
      }
    }
    results.set(lifecycle, Object.freeze({
      complete: state.complete,
      leakDetected: state.leakDetected,
      counts: Object.freeze(counts),
      leaks: Object.freeze(leaks),
      surfaceCompleteness: Object.freeze(surfaceCompleteness),
    }));
  };

  const snapshot = () => {
    const lifecycles = Object.fromEntries(LIFECYCLES.map((lifecycle) => {
      const result = results.get(lifecycle);
      return [lifecycle, result ?? Object.freeze({
        complete: false,
        leakDetected: false,
        counts: Object.freeze(Object.fromEntries(SURFACES.map((surface) => [surface, 0]))),
        leaks: Object.freeze(Object.fromEntries(SURFACES.map((surface) => [surface, false]))),
        surfaceCompleteness: Object.freeze(Object.fromEntries(SURFACES.map((surface) => [surface, false]))),
      })];
    }));
    return Object.freeze({
      complete: LIFECYCLES.every((lifecycle) => results.get(lifecycle)?.complete === true),
      leakDetected,
      truncated,
      unknownCacheOwnership,
      unknownIndexedDbOwnership,
      lifecycles: Object.freeze(lifecycles),
    });
  };

  return Object.freeze({ inspectLifecycle, snapshot });
}
