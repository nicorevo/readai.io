// ai-generated: Codex | human-reviewed: yes | date: 2026-07-24
import { EventEmitter } from "node:events";
import { describe, expect, it } from "vitest";
import { createBrowserEvidenceObserver } from "../../scripts/lib/browser-evidence-observer.mjs";

class FakeCdp extends EventEmitter {
  commands: Array<{ command: string; params?: unknown }> = [];
  sessionCommands: Array<{ sessionId: string; command: string; params?: unknown }> = [];
  sessionListeners = new Map<string, Map<string, Array<(payload: unknown) => void>>>();
  postData = "";
  async send(command: string, params?: unknown) {
    this.commands.push({ command, ...(params ? { params } : {}) });
    if (command === "Network.getRequestPostData") return { postData: this.postData };
  }
  async sendToSession(sessionId: string, command: string, params?: unknown) {
    this.sessionCommands.push({ sessionId, command, ...(params ? { params } : {}) });
  }
  onSessionEvent(sessionId: string, event: string, listener: (payload: unknown) => void) {
    const events = this.sessionListeners.get(sessionId) ?? new Map();
    const listeners = events.get(event) ?? [];
    listeners.push(listener);
    events.set(event, listeners);
    this.sessionListeners.set(sessionId, events);
  }
  emitSession(sessionId: string, event: string, payload: unknown) {
    for (const listener of this.sessionListeners.get(sessionId)?.get(event) ?? []) listener(payload);
  }
}

function setup() {
  const cdp = new FakeCdp();
  const browserCdp = new FakeCdp();
  const observer = createBrowserEvidenceObserver({
    cdp,
    browserCdp,
    localOrigin: "http://127.0.0.1:4173",
    artifactOrigins: ["https://models.example.test"],
    canaries: ["READAI_S8_canary"],
  });
  return { cdp, browserCdp, observer };
}

describe("browser evidence observer", () => {
  it("installs every listener and enables CDP before navigation", async () => {
    const { cdp, browserCdp, observer } = setup();

    await observer.attach();
    observer.markNavigationStarted();

    expect(cdp.commands).toEqual([
      { command: "Network.enable" },
      { command: "Page.enable", params: { enableFileChooserOpenedEvent: true } },
    ]);
    expect(browserCdp.commands).toContainEqual({
      command: "Target.setAutoAttach",
      params: {
        autoAttach: true,
        flatten: true,
        waitForDebuggerOnStart: true,
        filter: [
          { type: "worker", exclude: false },
          { type: "shared_worker", exclude: false },
          { type: "service_worker", exclude: false },
          { exclude: true },
        ],
      },
    });
    expect(browserCdp.commands).toContainEqual({
      command: "Target.setDiscoverTargets", params: { discover: true },
    });
    expect(browserCdp.commands).toContainEqual({
      command: "Browser.setDownloadBehavior",
      params: { behavior: "default", eventsEnabled: true },
    });
    expect(observer.snapshot()).toMatchObject({
      attachedBeforeNavigation: true,
      eventSourceMessages: 0,
      downloads: 0,
      fileChoosers: 0,
      webSockets: {
        closed: 0, created: 0, frameErrors: 0, receivedFrames: 0,
        requestHandshakes: 0, responseHandshakes: 0, sentFrames: 0, tracked: 0,
      },
    });
  });

  it("records navigation that starts before attachment as incomplete", async () => {
    const { observer } = setup();

    observer.markNavigationStarted();
    await observer.attach();

    expect(observer.snapshot()).toMatchObject({ attachedBeforeNavigation: false, complete: false });
  });

  it("fails closed when navigation was never declared", async () => {
    const { observer } = setup();
    await observer.attach();
    observer.beginPerformanceNavigation({
      navigationId: "nav-1", timeOrigin: 1_000, supportedEntryTypes: ["longtask"],
    });

    expect(observer.snapshot().complete).toBe(false);
  });

  it("joins request, response, cache, redirect, and loading-finished evidence", async () => {
    const { cdp, observer } = setup();
    await observer.attach();
    cdp.emit("Network.requestWillBeSent", {
      requestId: "1",
      type: "Fetch",
      hasExtraInfo: true,
      request: { url: "https://models.example.test/a.bin", method: "GET" },
    });
    cdp.emit("Network.requestWillBeSentExtraInfo", { requestId: "1", headers: {} });
    cdp.emit("Network.requestWillBeSent", {
      requestId: "1",
      type: "Fetch",
      hasExtraInfo: true,
      redirectResponse: {
        status: 302,
        encodedDataLength: 1024,
        fromDiskCache: true,
        fromServiceWorker: true,
        serviceWorkerResponseSource: "cache-storage",
      },
      request: { url: "https://models.example.test/b.bin", method: "GET" },
    });
    cdp.emit("Network.requestWillBeSentExtraInfo", { requestId: "1", headers: {} });
    cdp.emit("Network.responseReceived", {
      requestId: "1",
      response: { status: 200, fromDiskCache: false, fromServiceWorker: false },
    });
    cdp.emit("Network.loadingFinished", { requestId: "1", encodedDataLength: 2048 });

    expect(observer.snapshot().requests).toEqual([
      {
        cacheSource: "service-worker-cache-storage",
        category: "public-artifact",
        complete: true,
        encodedBytes: 1024,
        method: "GET",
        redirectIndex: 0,
        resourceType: "Fetch",
        source: "page",
        status: 302,
      },
      {
        cacheSource: "network",
        category: "public-artifact",
        complete: true,
        encodedBytes: 2048,
        method: "GET",
        redirectIndex: 1,
        resourceType: "Fetch",
        source: "page",
        status: 200,
      },
    ]);
  });

  it("records prefetch provenance and fails closed on missing response joins", async () => {
    const { cdp, observer } = setup();
    await observer.attach();
    cdp.emit("Network.requestWillBeSent", {
      requestId: "prefetch", type: "Fetch",
      hasExtraInfo: true,
      request: { url: "https://models.example.test/a.bin", method: "GET" },
    });
    cdp.emit("Network.requestWillBeSentExtraInfo", { requestId: "prefetch", headers: {} });
    cdp.emit("Network.responseReceived", {
      requestId: "prefetch",
      response: { status: 200, fromPrefetchCache: true },
    });
    cdp.emit("Network.loadingFinished", { requestId: "prefetch", encodedDataLength: 12 });
    cdp.emit("Network.requestWillBeSent", {
      requestId: "no-response", type: "Fetch",
      hasExtraInfo: true,
      request: { url: "https://models.example.test/b.bin", method: "GET" },
    });
    cdp.emit("Network.requestWillBeSentExtraInfo", { requestId: "no-response", headers: {} });
    cdp.emit("Network.loadingFinished", { requestId: "no-response", encodedDataLength: 8 });

    expect(observer.snapshot().requests[0]).toMatchObject({ cacheSource: "prefetch", complete: true });
    expect(observer.snapshot().requests[1]).toMatchObject({ complete: false });
    expect(observer.snapshot().complete).toBe(false);
  });

  it("keeps loadingFailed and missing extra-info joins incomplete", async () => {
    const { cdp, observer } = setup();
    await observer.attach();
    cdp.emit("Network.requestWillBeSent", {
      requestId: "failed", type: "Fetch",
      hasExtraInfo: true,
      request: { url: "https://models.example.test/a.bin", method: "GET" },
    });
    cdp.emit("Network.requestWillBeSentExtraInfo", { requestId: "failed", headers: {} });
    cdp.emit("Network.loadingFailed", { requestId: "failed" });
    cdp.emit("Network.requestWillBeSent", {
      requestId: "extra", type: "Fetch",
      hasExtraInfo: true,
      request: { url: "https://models.example.test/b.bin", method: "GET" },
    });
    cdp.emit("Network.requestWillBeSentExtraInfo", { requestId: "extra", headers: {} });
    cdp.emit("Network.responseReceived", {
      requestId: "extra", hasExtraInfo: true,
      response: { status: 200 },
    });
    cdp.emit("Network.loadingFinished", { requestId: "extra", encodedDataLength: 12 });
    cdp.emit("Network.requestWillBeSent", {
      requestId: "missing-request-extra", type: "Fetch", hasExtraInfo: true,
      request: { url: "https://models.example.test/c.bin", method: "GET" },
    });
    cdp.emit("Network.responseReceived", {
      requestId: "missing-request-extra", response: { status: 200 },
    });
    cdp.emit("Network.loadingFinished", {
      requestId: "missing-request-extra", encodedDataLength: 12,
    });

    expect(observer.snapshot().requests.map(({ complete }) => complete)).toEqual([false, false, false]);
    cdp.emit("Network.responseReceivedExtraInfo", {
      requestId: "extra", statusCode: 304, headers: { "Content-Range": "bytes 0-11/12" },
    });
    expect(observer.snapshot().requests[1]).toMatchObject({ complete: true, status: 304, ranged: true });
  });

  it("accepts a complete request when CDP declares no request ExtraInfo", async () => {
    const { cdp, observer } = setup();
    await observer.attach();
    cdp.emit("Network.requestWillBeSent", {
      requestId: "plain", type: "Fetch", hasExtraInfo: false,
      request: { url: "http://127.0.0.1:4173/a", method: "GET" },
    });
    cdp.emit("Network.responseReceived", {
      requestId: "plain", hasExtraInfo: false, response: { status: 200 },
    });
    cdp.emit("Network.loadingFinished", { requestId: "plain", encodedDataLength: 12 });

    expect(observer.snapshot().requests[0]).toMatchObject({ complete: true });
  });

  it("fails closed for orphan request and response ExtraInfo", async () => {
    const { cdp, observer } = setup();
    await observer.attach();
    cdp.emit("Network.requestWillBeSentExtraInfo", { requestId: "orphan-request", headers: {} });
    cdp.emit("Network.responseReceivedExtraInfo", {
      requestId: "orphan-response", statusCode: 200, headers: {},
    });

    expect(observer.snapshot()).toMatchObject({ complete: false, protocolComplete: false });
  });

  it("fails closed for multipart or file-bearing request payloads", async () => {
    const { cdp, observer } = setup();
    await observer.attach();
    cdp.emit("Network.requestWillBeSent", {
      requestId: "multipart", type: "Fetch",
      request: {
        url: "http://127.0.0.1:4173/upload",
        method: "POST",
        headers: { "Content-Type": "multipart/form-data; boundary=x" },
        hasPostData: true,
        postDataEntries: [{ bytes: "UkVBREFJX1M4X2NhbmFyeQ==" }],
      },
    });

    expect(observer.snapshot()).toMatchObject({
      complete: false,
      payloadInspectionComplete: false,
      protocolComplete: false,
      canaryDetected: true,
    });
  });

  it("bounds request hops and orphan ExtraInfo queues", async () => {
    const { cdp, observer } = setup();
    await observer.attach();
    for (let index = 0; index < 4_100; index += 1) {
      cdp.emit("Network.requestWillBeSent", {
        requestId: `bounded-${index}`,
        type: "Fetch",
        request: { url: "http://127.0.0.1:4173/a", method: "GET" },
      });
      cdp.emit("Network.requestWillBeSentExtraInfo", {
        requestId: `orphan-${index}`, headers: {},
      });
    }

    expect(observer.snapshot()).toMatchObject({
      complete: false,
      protocolComplete: false,
      truncated: true,
    });
    expect(observer.snapshot().requests.length).toBeLessThanOrEqual(4_096);
    expect(observer.snapshot().pendingExtraInfo).toBeLessThanOrEqual(4_096);
  });

  it("fails closed for incomplete joins, unknown origins, and canary-bearing frames", async () => {
    const { cdp, observer } = setup();
    await observer.attach();
    cdp.emit("Network.requestWillBeSent", {
      requestId: "pending",
      type: "XHR",
      request: { url: "https://unknown.invalid/api", method: "POST", postData: "READAI_S8_canary" },
    });
    cdp.emit("Network.webSocketCreated", {
      requestId: "socket",
      url: "wss://unknown.invalid/READAI_S8_canary",
    });
    cdp.emit("Network.webSocketWillSendHandshakeRequest", {
      requestId: "socket",
      request: { headers: { Cookie: "READAI_S8_canary" } },
    });
    cdp.emit("Network.webSocketHandshakeResponseReceived", {
      requestId: "socket", response: { headers: {} },
    });
    cdp.emit("Network.webSocketFrameSent", {
      requestId: "socket",
      response: { payloadData: "READAI_S8_canary" },
    });
    cdp.emit("Network.webSocketFrameReceived", {
      requestId: "socket", response: { payloadData: "READAI_S8_canary" },
    });
    cdp.emit("Network.webSocketClosed", { requestId: "socket" });
    cdp.emit("Network.eventSourceMessageReceived", {
      requestId: "pending", eventName: "message", data: "READAI_S8_canary",
    });

    expect(observer.snapshot()).toMatchObject({
      complete: false,
      canaryDetected: true,
      unknownOriginDetected: true,
      eventSourceMessages: 1,
      webSockets: {
        closed: 1, created: 1, frameErrors: 0, receivedFrames: 1,
        requestHandshakes: 1, responseHandshakes: 1, sentFrames: 1, tracked: 1,
      },
    });
  });

  it("fails closed for orphan socket frames, closes, and EventSource messages", async () => {
    const { cdp, observer } = setup();
    await observer.attach();
    cdp.emit("Network.webSocketFrameSent", {
      requestId: "orphan-socket", response: { payloadData: "READAI_S8_canary" },
    });
    cdp.emit("Network.webSocketClosed", { requestId: "orphan-close" });
    cdp.emit("Network.eventSourceMessageReceived", {
      requestId: "orphan-event-source", eventName: "message", data: "READAI_S8_canary",
    });

    expect(observer.snapshot()).toMatchObject({
      complete: false,
      protocolComplete: false,
      canaryDetected: true,
      eventSourceMessages: 1,
      webSockets: { closed: 1, sentFrames: 1, tracked: 0 },
    });
  });

  it("accepts messages from a declared EventSource request", async () => {
    const { cdp, observer } = setup();
    await observer.attach();
    cdp.emit("Network.requestWillBeSent", {
      requestId: "events", type: "EventSource", hasExtraInfo: false,
      request: { url: "http://127.0.0.1:4173/events", method: "GET" },
    });
    cdp.emit("Network.eventSourceMessageReceived", {
      requestId: "events", eventName: "message", data: "safe",
    });

    expect(observer.snapshot()).toMatchObject({ protocolComplete: true, eventSourceMessages: 1 });
  });

  it("scans socket errors and download URLs without serializing them", async () => {
    const { cdp, browserCdp, observer } = setup();
    await observer.attach();
    cdp.emit("Network.webSocketFrameError", {
      requestId: "missing", errorMessage: "READAI_S8_canary",
    });
    browserCdp.emit("Browser.downloadWillBegin", {
      guid: "download-2",
      suggestedFilename: "safe.bin",
      url: "http://127.0.0.1:4173/READAI_S8_canary",
    });

    expect(observer.snapshot()).toMatchObject({ canaryDetected: true, downloads: 1 });
    expect(JSON.stringify(observer.snapshot())).not.toContain("READAI_S8_canary");
  });

  it("bounds tracked WebSocket lifecycles", async () => {
    const { cdp, observer } = setup();
    await observer.attach();
    for (let index = 0; index < 4_100; index += 1) {
      cdp.emit("Network.webSocketCreated", {
        requestId: `socket-${index}`, url: "ws://127.0.0.1:4173/socket",
      });
    }

    expect(observer.snapshot()).toMatchObject({ complete: false, protocolComplete: false, truncated: true });
    expect(observer.snapshot().webSockets.tracked).toBeLessThanOrEqual(4_096);
  });

  it("scans extra headers and retrieves omitted post data before completeness", async () => {
    const { cdp, observer } = setup();
    cdp.postData = "READAI_S8_canary";
    await observer.attach();
    cdp.emit("Network.requestWillBeSent", {
      requestId: "body", type: "Fetch",
      request: {
        url: "http://127.0.0.1:4173/api", method: "POST", hasPostData: true,
      },
    });
    cdp.emit("Network.requestWillBeSentExtraInfo", {
      requestId: "body", headers: { Cookie: "READAI_S8_canary" },
    });
    expect(observer.snapshot()).toMatchObject({ complete: false, payloadInspectionComplete: false });
    await observer.settle();

    expect(observer.snapshot()).toMatchObject({ canaryDetected: true, payloadInspectionComplete: true });
    expect(cdp.commands).toContainEqual({
      command: "Network.getRequestPostData", params: { requestId: "body" },
    });
  });

  it("records native side-effect classes without payloads", async () => {
    const { cdp, browserCdp, observer } = setup();
    await observer.attach();
    cdp.emit("Page.fileChooserOpened", {});
    browserCdp.emit("Browser.downloadWillBegin", {
      guid: "download-1", suggestedFilename: "READAI_S8_canary.txt",
    });

    expect(observer.snapshot()).toMatchObject({
      canaryDetected: true,
      downloads: 1,
      fileChoosers: 1,
    });
    expect(JSON.stringify(observer.snapshot())).not.toContain(".txt");
  });

  it("fails closed until worker targets and long-task support share the performance clock", async () => {
    const { observer } = setup();
    await observer.attach();

    expect(observer.snapshot().complete).toBe(false);
    expect(observer).not.toHaveProperty("markLongTaskSupport");
    observer.beginPerformanceNavigation({
      navigationId: "nav-1", timeOrigin: 1_000, supportedEntryTypes: ["longtask"],
    });
    observer.markNavigationStarted({ navigationId: "nav-1", timeOrigin: 1_000 });
    observer.addActivityWindow({
      navigationId: "nav-1", timeOrigin: 1_000, start: 100, end: 200,
    });

    expect(observer.snapshot()).toMatchObject({
      workerCoverageComplete: true,
      longTaskObservationComplete: true,
    });
  });

  it("derives worker coverage from instrumented and terminated CDP targets", async () => {
    const { browserCdp, observer } = setup();
    await observer.attach();
    expect(observer).not.toHaveProperty("markWorkerCoverage");
    browserCdp.emit("Target.targetCreated", {
      targetInfo: { targetId: "worker-target", type: "worker", url: "http://secret.invalid/worker.js" },
    });
    browserCdp.emit("Target.attachedToTarget", {
      sessionId: "worker-session",
      targetInfo: { targetId: "worker-target", type: "worker", url: "http://secret.invalid/worker.js" },
    });
    await observer.settle();
    browserCdp.emit("Target.detachedFromTarget", {
      sessionId: "worker-session", targetId: "worker-target",
    });

    expect(browserCdp.sessionCommands).toEqual([
      { sessionId: "worker-session", command: "Network.enable" },
      { sessionId: "worker-session", command: "Runtime.runIfWaitingForDebugger" },
    ]);
    expect(observer.snapshot()).toMatchObject({
      workerCoverageComplete: true,
      workers: { discovered: 1, instrumented: 1, terminated: 1 },
    });
    expect(JSON.stringify(observer.snapshot())).not.toContain("worker-target");
    expect(JSON.stringify(observer.snapshot())).not.toContain("secret.invalid");
  });

  it("fails closed while a discovered worker is unattached", async () => {
    const { browserCdp, observer } = setup();
    await observer.attach();
    browserCdp.emit("Target.targetCreated", {
      targetInfo: { targetId: "pending-worker", type: "service_worker", url: "http://127.0.0.1/sw.js" },
    });

    expect(observer.snapshot()).toMatchObject({
      complete: false,
      workerCoverageComplete: false,
      workers: { discovered: 1, instrumented: 0, terminated: 0 },
    });
  });

  it("namespaces worker traffic and emits only page/worker source labels", async () => {
    const { cdp, browserCdp, observer } = setup();
    await observer.attach();
    browserCdp.emit("Target.attachedToTarget", {
      sessionId: "worker-session",
      targetInfo: { targetId: "worker-target", type: "worker", url: "http://127.0.0.1/worker.js" },
    });
    await observer.settle();
    cdp.emit("Network.requestWillBeSent", {
      requestId: "same-id", type: "Fetch", hasExtraInfo: false,
      request: { url: "http://127.0.0.1:4173/page", method: "GET" },
    });
    browserCdp.emitSession("worker-session", "Network.requestWillBeSent", {
      requestId: "same-id", type: "Fetch", hasExtraInfo: false,
      request: { url: "http://127.0.0.1:4173/worker", method: "GET" },
    });

    expect(observer.snapshot().requests).toMatchObject([
      { redirectIndex: 0, source: "page" },
      { redirectIndex: 0, source: "worker" },
    ]);
    expect(JSON.stringify(observer.snapshot())).not.toContain("worker-session");
    expect(JSON.stringify(observer.snapshot())).not.toContain("worker-target");
  });

  it("normalizes hostile protocol strings and malformed identifiers", async () => {
    const { cdp, observer } = setup();
    await observer.attach();
    cdp.emit("Network.requestWillBeSent", {
      requestId: undefined,
      type: "READAI_S8_canary",
      request: {
        url: "https://models.example.test/a.bin",
        method: "READAI_S8_canary",
      },
    });

    expect(observer.snapshot()).toMatchObject({ complete: false, protocolComplete: false });
    expect(JSON.stringify(observer.snapshot())).not.toContain("READAI_S8");
  });

  it("attributes only long tasks intersecting model activity windows", async () => {
    const { observer } = setup();
    await observer.attach();
    observer.beginPerformanceNavigation({
      navigationId: "nav-1", timeOrigin: 1_000, supportedEntryTypes: ["longtask"],
    });
    observer.addActivityWindow({ navigationId: "nav-1", timeOrigin: 1_000, start: 100, end: 200 });
    observer.recordLongTask({ navigationId: "nav-1", timeOrigin: 1_000, startTime: 50, duration: 25 });
    observer.recordLongTask({ navigationId: "nav-1", timeOrigin: 1_000, startTime: 190, duration: 30 });
    observer.recordLongTask({ navigationId: "nav-1", timeOrigin: 1_000, startTime: 220, duration: 50 });

    expect(observer.snapshot()).toMatchObject({
      longTasks: { count: 1, maxDuration: 30 },
    });
  });

  it("joins long tasks recorded before their activity window", async () => {
    const { observer } = setup();
    await observer.attach();
    observer.beginPerformanceNavigation({
      navigationId: "nav-1", timeOrigin: 1_000, supportedEntryTypes: ["longtask"],
    });
    observer.recordLongTask({ navigationId: "nav-1", timeOrigin: 1_000, startTime: 190, duration: 30 });
    observer.addActivityWindow({ navigationId: "nav-1", timeOrigin: 1_000, start: 100, end: 200 });

    expect(observer.snapshot().longTasks).toEqual({ count: 1, maxDuration: 30, observed: 1 });
  });

  it("fails closed for mismatched performance identity and hostile numbers", async () => {
    const { observer } = setup();
    await observer.attach();
    observer.beginPerformanceNavigation({
      navigationId: "nav-1", timeOrigin: 1_000, supportedEntryTypes: ["longtask"],
    });
    observer.addActivityWindow({ navigationId: "nav-2", timeOrigin: 1_000, start: 0, end: 10 });
    observer.recordLongTask({ navigationId: "nav-1", timeOrigin: 1_000, startTime: Infinity, duration: 1 });

    expect(observer.snapshot()).toMatchObject({
      complete: false, longTaskObservationComplete: false,
    });
  });

  it("bounds recorded long tasks", async () => {
    const { observer } = setup();
    await observer.attach();
    observer.beginPerformanceNavigation({
      navigationId: "nav-1", timeOrigin: 1_000, supportedEntryTypes: ["longtask"],
    });
    for (let index = 0; index < 4_100; index += 1) {
      observer.recordLongTask({
        navigationId: "nav-1", timeOrigin: 1_000, startTime: index, duration: 1,
      });
    }

    expect(observer.snapshot()).toMatchObject({
      complete: false, longTaskObservationComplete: false, truncated: true,
      longTasks: { observed: 4_096 },
    });
  });
});
