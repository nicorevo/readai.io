// ai-generated: Codex | human-reviewed: yes | date: 2026-07-24
import { describe, expect, it } from "vitest";
import {
  REQUIRED_CRITERIA,
  calculateVerdict,
  canaryEncodings,
  classifyDiagnostic,
  classifyRequest,
  classifyStorageFailure,
  createEvidenceRow,
  displayStatus,
  serializeEvidence,
} from "../../scripts/lib/release-verification.mjs";

describe("release verification evidence boundary", () => {
  it("generates the bounded exact, URI, JSON, and Base64 canary forms", () => {
    expect(canaryEncodings("READAI_S8_a/b")).toEqual([
      "READAI_S8_a/b",
      "READAI_S8_a%2Fb",
      '"READAI_S8_a/b"',
      "UkVBREFJX1M4X2EvYg==",
    ]);
  });

  it("accepts only approved categories, metric names, and finite metric values", () => {
    const row = createEvidenceRow({
      criterion: "deterministic-baseline",
      status: "pass",
      category: "vitest-green",
      metrics: { tests: 208, complete: true },
    });

    expect(row).toEqual({
      criterion: "deterministic-baseline",
      status: "pass",
      category: "vitest-green",
      metrics: { complete: true, tests: 208 },
    });
    expect(Object.isFrozen(row)).toBe(true);
    expect(() => createEvidenceRow({
      criterion: "privacy-network",
      status: "pass",
      category: "fabricated-success",
    })).toThrow("Invalid evidence category");
    expect(() => createEvidenceRow({
      criterion: "privacy-network",
      status: "pass",
      category: "scan-complete",
      metrics: { payload: "raw answer" },
    })).toThrow("Invalid evidence metric");
    expect(() => createEvidenceRow({
      criterion: "privacy-network",
      status: "pass",
      category: "scan-complete",
      metrics: { "invented-proof": true },
    })).toThrow("Invalid evidence metric name");
  });

  it("revalidates nested rows before serializing the closed evidence shape", () => {
    const serialized = serializeEvidence({
      runId: "sha256:0123456789abcdef",
      rows: [createEvidenceRow({
        criterion: "production-build",
        status: "pass",
        category: "build-green",
      })],
      rawPrompt: "READAI_S8_secret",
    } as never);

    expect(JSON.parse(serialized)).toEqual({
      runId: "sha256:0123456789abcdef",
      rows: [{ criterion: "production-build", status: "pass", category: "build-green" }],
    });
    expect(serialized).not.toContain("rawPrompt");
    expect(serialized).not.toContain("READAI_S8_secret");
    expect(() => serializeEvidence({
      runId: "sha256:0123456789abcdef",
      rows: [{
        criterion: "production-build",
        status: "pass",
        category: "build-green",
        rawPrompt: "READAI_S8_secret",
      }],
    })).toThrow("Unknown evidence field");
  });

  it("captures envelope fields once before serialization", () => {
    const row = createEvidenceRow({
      criterion: "production-build",
      status: "pass",
      category: "build-green",
    });
    let runReads = 0;
    let rowReads = 0;
    const envelope = {
      get runId() {
        runReads += 1;
        return runReads === 1 ? "sha256:0123456789abcdef" : "READAI_S8_secret";
      },
      get rows() {
        rowReads += 1;
        return rowReads === 1 ? [row] : [{ rawPrompt: "READAI_S8_secret" }];
      },
    };

    const serialized = serializeEvidence(envelope);

    expect(runReads).toBe(1);
    expect(rowReads).toBe(1);
    expect(serialized).not.toContain("READAI_S8_secret");
  });

  it("snapshots row-array elements before validating and serializing", () => {
    const row = createEvidenceRow({
      criterion: "production-build",
      status: "pass",
      category: "build-green",
    });
    let reads = 0;
    const rows = new Proxy([row], {
      get(target, property, receiver) {
        if (property === "0") {
          reads += 1;
          return reads === 1 ? row : { rawPrompt: "READAI_S8_secret" };
        }
        return Reflect.get(target, property, receiver);
      },
    });

    const serialized = serializeEvidence({ runId: "sha256:0123456789abcdef", rows });

    expect(reads).toBe(1);
    expect(serialized).not.toContain("READAI_S8_secret");
  });

  it("reduces nested diagnostics to a safe category without retaining values", () => {
    const diagnostic = {
      prompt: "private prompt",
      answer: { completion: "READAI_S8_a/b" },
      payload: "cookie=credential",
      profilePath: "/daily/profile",
    };

    const result = classifyDiagnostic(diagnostic, ["READAI_S8_a/b"]);

    expect(result).toEqual({
      category: "sensitive-diagnostic",
      canaryDetected: true,
      complete: true,
    });
    expect(JSON.stringify(result)).not.toContain("private prompt");
    expect(JSON.stringify(result)).not.toContain("READAI_S8");
  });

  it("fails closed when diagnostic traversal exceeds its bound", () => {
    const diagnostic = Object.fromEntries(
      Array.from({ length: 4_097 }, (_, index) => [`item${index}`, index]),
    );

    expect(classifyDiagnostic(diagnostic, ["READAI_S8_absent"])).toEqual({
      category: "observer-incomplete",
      canaryDetected: false,
      complete: false,
    });
  });

  it("fails closed for deep diagnostics and throwing accessors", () => {
    let deep: Record<string, unknown> = {};
    for (let index = 0; index < 5_000; index += 1) deep = { child: deep };
    const hostile = Object.defineProperty({}, "secret", {
      enumerable: true,
      get: () => { throw new Error("READAI_S8_secret"); },
    });

    expect(classifyDiagnostic(deep, ["READAI_S8_absent"]).complete).toBe(false);
    expect(classifyDiagnostic(hostile, ["READAI_S8_absent"])).toEqual({
      category: "observer-incomplete",
      canaryDetected: false,
      complete: false,
    });
  });

  it("classifies requests by exact origin without suffix matching", () => {
    const options = {
      localOrigin: "http://127.0.0.1:4173",
      artifactOrigins: ["https://models.example.test"],
    };

    expect(classifyRequest("http://127.0.0.1:4173/assets/app.js", options)).toBe("localhost");
    expect(classifyRequest("https://models.example.test/model.bin", options)).toBe("public-artifact");
    expect(classifyRequest("https://models.example.test.evil.invalid/model.bin", options)).toBe("unknown-origin");
    expect(classifyRequest("not a URL", options)).toBe("invalid-url");
    expect(classifyRequest("https://models.example.test/model.bin", {
      ...options,
      artifactOrigins: "https://models.example.test.evil",
    } as never)).toBe("invalid-configuration");
    expect(classifyRequest("https://models.example.test/model.bin", {
      ...options,
      localOrigin: "not an origin",
    })).toBe("invalid-configuration");
  });

  it("maps the machine status to the approved human-facing wording", () => {
    expect(displayStatus("not-verified")).toBe("not verified");
  });
});

describe("release verdict precedence", () => {
  const passCategory = (criterion: string) => {
    if (criterion === "deterministic-baseline") return "vitest-green";
    if (criterion === "production-build") return "build-green";
    if (criterion === "privacy-network" || criterion === "privacy-storage") {
      return "scan-complete";
    }
    return "verified";
  };
  const pass = (criterion: string) => createEvidenceRow({
    criterion,
    status: "pass",
    category: passCategory(criterion),
  });
  const completeRows = () => REQUIRED_CRITERIA.map((criterion) =>
    criterion === "previous-chrome"
      ? createEvidenceRow({ criterion, status: "not-verified", category: "manual-residual" })
      : pass(criterion));
  const replace = (rows: ReturnType<typeof pass>[], row: ReturnType<typeof pass>) =>
    rows.map((current) => current.criterion === row.criterion ? row : current);

  it("returns fail when any mandatory criterion fails or is unverified", () => {
    expect(calculateVerdict(replace(completeRows(), createEvidenceRow({
      criterion: "worker-recovery",
      status: "fail",
      category: "recovery-failed",
    })))).toBe("fail");
    expect(calculateVerdict(replace(completeRows(), createEvidenceRow({
      criterion: "privacy-network",
      status: "not-verified",
      category: "observer-incomplete",
    })))).toBe("fail");
  });

  it("permits only the two storage-dependent deferrals with an approved cause", () => {
    const deferred = (criterion: string, failure?: unknown) => createEvidenceRow({
      criterion,
      status: "deferred",
      category: "storage-blocked",
      ...(failure ? { storageObservation: classifyStorageFailure(failure) } : {}),
    });

    const withColdDeferred = replace(
      completeRows(),
      deferred("model-cold-readiness", new DOMException("quota", "QuotaExceededError")),
    );
    expect(calculateVerdict(replace(
      withColdDeferred,
      deferred("warm-cache-reuse", new DOMException("quota", "QuotaExceededError")),
    ))).toBe("conditional-pass");
    expect(() => deferred("worker-recovery", new DOMException("quota", "QuotaExceededError"))).toThrow(
      "Invalid deferred criterion",
    );
    expect(() => deferred("model-cold-readiness")).toThrow("Invalid storage cause");
    expect(() => createEvidenceRow({
      criterion: "model-cold-readiness",
      status: "deferred",
      category: "storage-blocked",
      storageObservation: { cause: "quota-exceeded", source: "dom-exception", complete: true },
    })).toThrow("Untrusted storage observation");
    expect(calculateVerdict(replace(
      completeRows(),
      deferred("warm-cache-reuse", new DOMException("quota", "QuotaExceededError")),
    ))).toBe("fail");
  });

  it("fails incomplete evidence and keeps previous Chrome conditional", () => {
    expect(calculateVerdict([pass("production-build")])).toBe("fail");
    expect(calculateVerdict(completeRows())).toBe("conditional-pass");
    expect(calculateVerdict(completeRows().filter(
      ({ criterion }) => criterion !== "previous-chrome",
    ))).toBe("fail");
  });

  it("passes only one complete unique mandatory evidence set", () => {
    const passing = replace(completeRows(), pass("previous-chrome"));
    expect(calculateVerdict(passing)).toBe("pass");
    expect(calculateVerdict([...completeRows(), pass(REQUIRED_CRITERIA[0])])).toBe("fail");
    expect(calculateVerdict([])).toBeNull();
  });

  it("rejects status/category contradictions", () => {
    expect(() => createEvidenceRow({
      criterion: "worker-recovery",
      status: "pass",
      category: "recovery-failed",
    })).toThrow("Evidence category contradicts status");
    expect(() => createEvidenceRow({
      criterion: "privacy-network",
      status: "pass",
      category: "observer-incomplete",
    })).toThrow("Evidence category contradicts status");
    expect(() => createEvidenceRow({
      criterion: "evidence-sanitized",
      status: "pass",
      category: "sensitive-diagnostic",
    })).toThrow("Evidence category contradicts status");
    expect(() => createEvidenceRow({
      criterion: "worker-recovery",
      status: "pass",
      category: "diagnostic-redacted",
    })).toThrow("Evidence category does not match criterion");
    expect(() => createEvidenceRow({
      criterion: "privacy-network",
      status: "pass",
      category: "build-green",
    })).toThrow("Evidence category does not match criterion");
    expect(() => createEvidenceRow({
      criterion: "mandatory-review",
      status: "pass",
      category: "scan-complete",
    })).toThrow("Evidence category does not match criterion");
  });
});
