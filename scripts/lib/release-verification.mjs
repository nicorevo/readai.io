// ai-generated: Codex | human-reviewed: yes | date: 2026-07-24
import { Buffer } from "node:buffer";

const IDENTIFIER = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const STATUSES = new Set(["pass", "fail", "not-verified", "deferred"]);
const DEFERRED_CRITERIA = new Set(["model-cold-readiness", "warm-cache-reuse"]);
const CATEGORIES = new Set([
  "build-green", "diagnostic-redacted", "manual-residual", "observer-incomplete",
  "recovery-failed", "scan-complete", "sensitive-diagnostic", "storage-blocked",
  "verified", "vitest-green",
]);
const METRIC_NAMES = new Set([
  "complete", "duration-ms", "entry-count", "error-count", "max-long-task-ms",
  "request-count", "tests", "transferred-bytes", "turn-count",
]);
const ROW_FIELDS = new Set([
  "criterion", "status", "category", "metrics", "storageObservation",
]);
const PASS_CATEGORIES = new Set([
  "build-green", "diagnostic-redacted", "scan-complete", "verified", "vitest-green",
]);
const FAIL_CATEGORIES = new Set([
  "observer-incomplete", "recovery-failed", "sensitive-diagnostic",
]);
const trustedStorageObservations = new WeakSet();
const trustedEvidenceRows = new WeakSet();

export const REQUIRED_CRITERIA = Object.freeze([
  "deterministic-baseline", "production-build", "service-worker-e2e",
  "structured-turn-smoke", "environment-recorded", "consent-gate",
  "model-cold-readiness", "canonical-interview", "generation-timeout",
  "ui-responsiveness", "warm-cache-reuse", "privacy-network", "privacy-storage",
  "ephemeral-interview-state", "worker-recovery", "accessibility",
  "reader-regression", "chromium-secondary", "audit-bundle-residuals",
  "evidence-sanitized", "mandatory-review", "previous-chrome",
]);
const CRITERIA = new Set(REQUIRED_CRITERIA);

function requireIdentifier(value, label) {
  if (typeof value !== "string" || !IDENTIFIER.test(value)) {
    throw new TypeError(`Invalid evidence ${label}`);
  }
  return value;
}

export function canaryEncodings(canary) {
  if (typeof canary !== "string" || canary.length === 0 || canary.length > 512) {
    throw new TypeError("Invalid canary");
  }
  return Object.freeze([
    canary,
    encodeURIComponent(canary),
    JSON.stringify(canary),
    Buffer.from(canary, "utf8").toString("base64"),
  ]);
}

export function createEvidenceRow(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("Invalid evidence row");
  }
  const unknownField = Object.keys(input).find((key) => !ROW_FIELDS.has(key));
  if (unknownField) throw new TypeError("Unknown evidence field");
  const criterion = requireIdentifier(input.criterion, "criterion");
  if (!CRITERIA.has(criterion)) throw new TypeError("Invalid evidence criterion");
  const category = requireIdentifier(input.category, "category");
  if (!CATEGORIES.has(category)) throw new TypeError("Invalid evidence category");
  if (!STATUSES.has(input.status)) throw new TypeError("Invalid evidence status");

  const categoryMatchesStatus =
    (input.status === "pass" && PASS_CATEGORIES.has(category)) ||
    (input.status === "fail" && FAIL_CATEGORIES.has(category)) ||
    (input.status === "not-verified" && ["manual-residual", "observer-incomplete"].includes(category)) ||
    (input.status === "deferred" && category === "storage-blocked");
  if (!categoryMatchesStatus) throw new TypeError("Evidence category contradicts status");
  if (input.status === "pass") {
    const expected = criterion === "deterministic-baseline"
      ? new Set(["vitest-green", "verified"])
      : criterion === "production-build"
        ? new Set(["build-green"])
        : criterion === "privacy-network" || criterion === "privacy-storage"
          ? new Set(["scan-complete"])
          : criterion === "evidence-sanitized"
            ? new Set(["diagnostic-redacted", "verified"])
            : new Set(["verified"]);
    if (!expected.has(category)) throw new TypeError("Evidence category does not match criterion");
  }

  let storageCause;
  if (input.status === "deferred") {
    if (!DEFERRED_CRITERIA.has(criterion)) throw new TypeError("Invalid deferred criterion");
    if (!input.storageObservation) throw new TypeError("Invalid storage cause");
    if (!trustedStorageObservations.has(input.storageObservation)) {
      throw new TypeError("Untrusted storage observation");
    }
    storageCause = input.storageObservation.cause;
  } else if (input.storageObservation !== undefined) {
    throw new TypeError("Unexpected storage cause");
  }

  let metrics;
  if (input.metrics !== undefined) {
    if (!input.metrics || typeof input.metrics !== "object" || Array.isArray(input.metrics)) {
      throw new TypeError("Invalid evidence metrics");
    }
    metrics = {};
    for (const key of Object.keys(input.metrics).sort()) {
      requireIdentifier(key, "metric name");
      if (!METRIC_NAMES.has(key)) throw new TypeError("Invalid evidence metric name");
      const value = input.metrics[key];
      if (typeof value !== "boolean" && !(typeof value === "number" && Number.isFinite(value))) {
        throw new TypeError("Invalid evidence metric");
      }
      metrics[key] = value;
    }
    metrics = Object.freeze(metrics);
  }

  const row = Object.freeze({
    criterion,
    status: input.status,
    category,
    ...(storageCause ? { storageCause } : {}),
    ...(metrics ? { metrics } : {}),
  });
  trustedEvidenceRows.add(row);
  return row;
}

export function classifyStorageFailure(value) {
  let cause;
  let source;
  if (value instanceof DOMException && value.name === "QuotaExceededError") {
    cause = "quota-exceeded";
    source = "dom-exception";
  } else if (value?.code === "CACHE_BACKEND_UNAVAILABLE") {
    cause = "cache-backend-unavailable";
    source = "cache-probe";
  } else {
    return null;
  }
  const observation = Object.freeze({ cause, source, complete: true });
  trustedStorageObservations.add(observation);
  return observation;
}

export function calculateVerdict(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return null;
  if (!rows.every((row) => trustedEvidenceRows.has(row))) return "fail";
  const validated = rows;
  const byCriterion = new Map(validated.map((row) => [row.criterion, row]));
  if (byCriterion.size !== validated.length) return "fail";
  if (REQUIRED_CRITERIA.some((criterion) => !byCriterion.has(criterion))) return "fail";

  const previousChrome = byCriterion.get("previous-chrome");
  const acceptedPreviousResidual = previousChrome?.status === "not-verified" &&
    previousChrome.category === "manual-residual";
  if (validated.some(({ criterion, status }) =>
    (status === "fail" || status === "not-verified") &&
    !(criterion === "previous-chrome" && acceptedPreviousResidual))) {
    return "fail";
  }
  const cold = byCriterion.get("model-cold-readiness");
  const warm = byCriterion.get("warm-cache-reuse");
  if (warm?.status === "deferred" &&
      (cold?.status !== "deferred" || cold.storageCause !== warm.storageCause)) {
    return "fail";
  }
  if (validated.some(({ status }) => status === "deferred") || acceptedPreviousResidual) {
    return "conditional-pass";
  }
  return "pass";
}

export function displayStatus(status) {
  if (!STATUSES.has(status)) throw new TypeError("Invalid evidence status");
  return status === "not-verified" ? "not verified" : status;
}

export function classifyDiagnostic(value, canaries) {
  const needles = canaries.flatMap(canaryEncodings);
  const sensitiveKeys = /answer|completion|cookie|credential|payload|profile|prompt|secret/i;
  const seen = new WeakSet();
  let canaryDetected = false;
  let sensitive = false;
  let visited = 0;
  let complete = true;
  const stack = [{ value, key: "" }];
  while (stack.length > 0 && complete) {
    const { value: current, key } = stack.pop();
    if (++visited > 4096) {
      complete = false;
      break;
    }
    if (sensitiveKeys.test(key)) sensitive = true;
    if (typeof current === "string") {
      if (needles.some((needle) => current.includes(needle))) canaryDetected = true;
      continue;
    }
    if (!current || typeof current !== "object" || seen.has(current)) continue;
    seen.add(current);
    try {
      for (const childKey of Reflect.ownKeys(current)) {
        if (typeof childKey !== "string") continue;
        const descriptor = Object.getOwnPropertyDescriptor(current, childKey);
        if (!descriptor || !("value" in descriptor)) {
          complete = false;
          break;
        }
        stack.push({ value: descriptor.value, key: childKey });
      }
    } catch {
      complete = false;
    }
  }
  return Object.freeze({
    category: !complete
      ? "observer-incomplete"
      : sensitive || canaryDetected ? "sensitive-diagnostic" : "diagnostic-redacted",
    canaryDetected,
    complete,
  });
}

export function classifyRequest(value, { localOrigin, artifactOrigins }) {
  const canonicalOrigin = (origin) => {
    if (typeof origin !== "string") return false;
    try {
      const parsed = new URL(origin);
      return parsed.origin === origin && parsed.username === "" && parsed.password === "";
    } catch {
      return false;
    }
  };
  if (!canonicalOrigin(localOrigin) || !Array.isArray(artifactOrigins) ||
      !artifactOrigins.every(canonicalOrigin)) {
    return "invalid-configuration";
  }
  let url;
  try {
    url = new URL(value);
  } catch {
    return "invalid-url";
  }
  if (url.origin === localOrigin) return "localhost";
  return artifactOrigins.includes(url.origin) ? "public-artifact" : "unknown-origin";
}

export function serializeEvidence(input) {
  if (!input || typeof input !== "object") throw new TypeError("Invalid evidence envelope");
  const runId = input.runId;
  const inputRows = input.rows;
  if (typeof runId !== "string" || !/^sha256:[a-f0-9]{16,64}$/.test(runId)) {
    throw new TypeError("Invalid evidence envelope");
  }
  if (!Array.isArray(inputRows)) throw new TypeError("Invalid evidence rows");
  const rows = [...inputRows];
  if (!rows.every((row) => trustedEvidenceRows.has(row))) {
    const hasUnknown = rows.some((row) => row && typeof row === "object" &&
      Object.keys(row).some((key) => !ROW_FIELDS.has(key)));
    throw new TypeError(hasUnknown ? "Unknown evidence field" : "Untrusted evidence row");
  }
  return JSON.stringify({ runId, rows });
}
