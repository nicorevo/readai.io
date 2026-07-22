// ai-generated: Codex | human-reviewed: yes | date: 2026-07-22
export const PROTOCOL_VERSION = 1 as const;

export type WorkerRequest = {
  version: typeof PROTOCOL_VERSION;
  type: "capability";
};

export type WorkerResponse = {
  version: typeof PROTOCOL_VERSION;
  type: "capability";
  webGpu: boolean;
};

export type CapabilityMessageEvent = {
  data: unknown;
  source: { postMessage(message: unknown): void } | null;
  stopImmediatePropagation(): void;
  waitUntil(work: Promise<unknown>): void;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isWorkerRequest(value: unknown): value is WorkerRequest {
  return (
    isRecord(value) &&
    value.version === PROTOCOL_VERSION &&
    value.type === "capability"
  );
}

export function isWorkerResponse(value: unknown): value is WorkerResponse {
  return (
    isRecord(value) &&
    value.version === PROTOCOL_VERSION &&
    value.type === "capability" &&
    typeof value.webGpu === "boolean"
  );
}

export function handleCapabilityRequest(
  event: CapabilityMessageEvent,
  detectCapability: () => Promise<boolean>,
): boolean {
  if (!isWorkerRequest(event.data)) {
    return false;
  }

  event.stopImmediatePropagation();
  const response = detectCapability()
    .catch(() => false)
    .then((webGpu) => {
      event.source?.postMessage({
        version: PROTOCOL_VERSION,
        type: "capability",
        webGpu,
      });
    });
  event.waitUntil(response);
  return true;
}
