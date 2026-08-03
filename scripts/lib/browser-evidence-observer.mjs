// ai-generated: Codex | human-reviewed: yes | date: 2026-07-24
import { canaryEncodings, classifyRequest } from "./release-verification.mjs";

// Protocol sources:
// https://chromedevtools.github.io/devtools-protocol/tot/Network/
// https://chromedevtools.github.io/devtools-protocol/tot/Page/
// https://chromedevtools.github.io/devtools-protocol/tot/Browser/
export function createBrowserEvidenceObserver(options) {
  const MAX_REQUEST_HOPS = 4_096;
  const { cdp, browserCdp, localOrigin, artifactOrigins, canaries } = options;
  const needles = canaries.flatMap(canaryEncodings);
  const chains = new Map();
  const requestExtraQueues = new Map();
  const responseExtraQueues = new Map();
  const sockets = new Map();
  const workers = new Map();
  const workerSessions = new Map();
  const windows = [];
  const longTasks = [];
  const pendingPayloads = new Set();
  const pendingWorkerOperations = new Set();
  const relevantEvents = [
    "Network.requestWillBeSent", "Network.requestWillBeSentExtraInfo",
    "Network.responseReceived", "Network.responseReceivedExtraInfo",
    "Network.requestServedFromCache", "Network.loadingFinished", "Network.loadingFailed",
    "Network.webSocketCreated", "Network.webSocketWillSendHandshakeRequest",
    "Network.webSocketHandshakeResponseReceived", "Network.webSocketFrameSent",
    "Network.webSocketFrameReceived", "Network.webSocketFrameError",
    "Network.webSocketClosed", "Network.eventSourceMessageReceived",
    "Page.fileChooserOpened", "Browser.downloadWillBegin",
  ];
  const eventCounts = Object.fromEntries(relevantEvents.map((event) => [event, 0]));
  const methods = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
  const resourceTypes = new Set([
    "Document", "Stylesheet", "Image", "Media", "Font", "Script", "TextTrack",
    "XHR", "Fetch", "Prefetch", "EventSource", "WebSocket", "Manifest", "Ping", "Other",
  ]);
  let attached = false;
  let navigationStarted = false;
  let attachedBeforeNavigation = false;
  let canaryDetected = false;
  let protocolComplete = true;
  let payloadInspectionComplete = true;
  let opaquePayloadDetected = false;
  let unknownOriginDetected = false;
  let longTaskObservationComplete = false;
  let performanceIdentity;
  let performanceInvalid = false;
  let performanceNavigationMatched = false;
  let downloads = 0;
  let fileChoosers = 0;
  let eventSourceMessages = 0;
  let requestHopCount = 0;
  let pendingExtraInfo = 0;
  let truncated = false;
  const pageContext = Object.freeze({ scope: "page", source: "page" });
  const increment = (value) => value < Number.MAX_SAFE_INTEGER ? value + 1 : value;

  const containsCanary = (value) => {
    const detected = typeof value === "string" && needles.some((needle) => value.includes(needle));
    canaryDetected ||= detected;
  };
  const scanRecord = (value) => {
    try { containsCanary(JSON.stringify(value)); } catch { protocolComplete = false; }
  };
  const classify = (url) => {
    const category = classifyRequest(url, { localOrigin, artifactOrigins });
    unknownOriginDetected ||= !["localhost", "public-artifact"].includes(category);
    containsCanary(url);
    return category;
  };
  const boundedNumber = (value, maximum = Number.MAX_SAFE_INTEGER) =>
    Number.isFinite(value) && value >= 0 && value <= maximum ? value : 0;
  const normalizedCacheSource = (response = {}) => {
    if (response.fromPrefetchCache === true) return "prefetch";
    if (response.fromServiceWorker === true) {
      const source = response.serviceWorkerResponseSource ?? response.serviceWorkerRouterInfo?.actualSourceType;
      const known = new Set(["cache-storage", "fallback-code", "http-cache", "network"]);
      return known.has(source) ? `service-worker-${source}` : "service-worker-unknown";
    }
    return response.fromDiskCache === true ? "disk" : "network";
  };
  const scopedId = (context, requestId) => `${context.scope}\u0000${requestId}`;
  const currentHop = (requestId, context) => chains.get(scopedId(context, requestId))?.at(-1);
  const enqueueExtra = (queues, event) => {
    if (typeof event.requestId !== "string" || !event.requestId) {
      protocolComplete = false;
      scanRecord(event.headers);
      return;
    }
    if (pendingExtraInfo >= MAX_REQUEST_HOPS) {
      truncated = true;
      protocolComplete = false;
      scanRecord(event.headers);
      return;
    }
    const requestId = event.requestId;
    const queue = queues.get(requestId) ?? [];
    queues.set(requestId, queue);
    queue.push(event);
    pendingExtraInfo += 1;
  };
  const takeExtra = (queues, requestId) => {
    const queue = queues.get(requestId);
    const extra = queue?.shift();
    if (!extra) return undefined;
    pendingExtraInfo -= 1;
    if (queue.length === 0) queues.delete(requestId);
    return extra;
  };
  const applyRequestExtra = (hop, extra) => {
    hop.requestExtraReceived = true;
    scanRecord(extra.headers);
  };
  const applyResponseExtra = (hop, extra) => {
    hop.responseExtraReceived = true;
    hop.status = boundedNumber(extra.statusCode, 599);
    try {
      hop.ranged = Object.keys(extra.headers ?? {}).some((key) => key.toLowerCase() === "content-range");
      scanRecord(extra.headers);
    } catch {
      protocolComplete = false;
    }
  };
  const expectResponseExtra = (requestKey, hop) => {
    hop.expectsResponseExtra = true;
    const queued = takeExtra(responseExtraQueues, requestKey);
    if (queued) applyResponseExtra(hop, queued);
  };
  const beginHop = (event, context = pageContext) => {
    if (typeof event.requestId !== "string" || !event.requestId) {
      protocolComplete = false;
      scanRecord(event);
      return;
    }
    if (requestHopCount >= MAX_REQUEST_HOPS) {
      truncated = true;
      protocolComplete = false;
      scanRecord(event.request);
      return;
    }
    const requestKey = scopedId(context, event.requestId);
    const chain = chains.get(requestKey) ?? [];
    if (event.redirectResponse && chain.length > 0) {
      const previous = chain.at(-1);
      previous.status = boundedNumber(event.redirectResponse.status, 599);
      previous.cacheSource = normalizedCacheSource(event.redirectResponse);
      previous.encodedBytes = boundedNumber(event.redirectResponse.encodedDataLength);
      previous.hasResponse = true;
      previous.finished = Number.isFinite(event.redirectResponse.encodedDataLength);
      if (event.redirectHasExtraInfo === true) expectResponseExtra(requestKey, previous);
    }
    containsCanary(event.type);
    containsCanary(event.request?.method);
    const hop = {
      category: classify(event.request?.url), cacheSource: "network", encodedBytes: 0,
      expectsRequestExtra: event.hasExtraInfo === true,
      expectsResponseExtra: false, responseExtraReceived: false, failed: false,
      finished: false, hasRequest: true, hasResponse: false,
      method: methods.has(event.request?.method) ? event.request.method : "other",
      ranged: false, redirectIndex: chain.length,
      resourceType: resourceTypes.has(event.type) ? event.type : "Other", status: 0,
      requestExtraReceived: false,
      source: context.source,
    };
    chain.push(hop);
    requestHopCount += 1;
    chains.set(requestKey, chain);
    if (hop.expectsRequestExtra) {
      const queuedRequestExtra = takeExtra(requestExtraQueues, requestKey);
      if (queuedRequestExtra) applyRequestExtra(hop, queuedRequestExtra);
    }
    scanRecord(event.request?.headers);
    containsCanary(event.request?.postData);
    scanRecord(event.request?.postDataEntries);
    const contentType = Object.entries(event.request?.headers ?? {}).find(
      ([name]) => name.toLowerCase() === "content-type",
    )?.[1];
    const multipart = typeof contentType === "string" &&
      contentType.toLowerCase().startsWith("multipart/form-data");
    const fileBearingPayload = multipart || Array.isArray(event.request?.postDataEntries);
    if (fileBearingPayload) {
      opaquePayloadDetected = true;
      payloadInspectionComplete = false;
      protocolComplete = false;
    } else if (event.request?.hasPostData === true && typeof event.request?.postData !== "string") {
      payloadInspectionComplete = false;
      const inspection = cdp.send("Network.getRequestPostData", { requestId: event.requestId })
        .then((result) => {
          if (typeof result?.postData !== "string") throw new TypeError("Missing post data");
          containsCanary(result.postData);
        })
        .catch(() => { protocolComplete = false; })
        .finally(() => {
          pendingPayloads.delete(inspection);
          payloadInspectionComplete = !opaquePayloadDetected && pendingPayloads.size === 0;
        });
      pendingPayloads.add(inspection);
    }
  };

  const listeners = {
    "Network.requestWillBeSent": beginHop,
    "Network.requestWillBeSentExtraInfo": (event, context = pageContext) => {
      const requestKey = scopedId(context, event.requestId);
      const hop = chains.get(requestKey)?.find(
        (candidate) => candidate.expectsRequestExtra && !candidate.requestExtraReceived,
      );
      if (hop) applyRequestExtra(hop, event);
      else enqueueExtra(requestExtraQueues, { ...event, requestId: requestKey });
    },
    "Network.responseReceived": (event, context = pageContext) => {
      const hop = currentHop(event.requestId, context);
      if (!hop) { protocolComplete = false; return; }
      hop.status = boundedNumber(event.response?.status, 599);
      hop.cacheSource = normalizedCacheSource(event.response);
      hop.hasResponse = true;
      if (event.hasExtraInfo === true) expectResponseExtra(scopedId(context, event.requestId), hop);
    },
    "Network.responseReceivedExtraInfo": (event, context = pageContext) => {
      const requestKey = scopedId(context, event.requestId);
      const hop = chains.get(requestKey)?.find(
        (candidate) => candidate.expectsResponseExtra && !candidate.responseExtraReceived,
      );
      if (hop) applyResponseExtra(hop, event);
      else enqueueExtra(responseExtraQueues, { ...event, requestId: requestKey });
    },
    "Network.requestServedFromCache": (event, context = pageContext) => {
      const hop = currentHop(event.requestId, context);
      if (hop) hop.cacheSource = "memory"; else protocolComplete = false;
    },
    "Network.loadingFinished": (event, context = pageContext) => {
      const hop = currentHop(event.requestId, context);
      if (!hop || !Number.isFinite(event.encodedDataLength) || event.encodedDataLength < 0) {
        protocolComplete = false;
        return;
      }
      hop.encodedBytes = boundedNumber(event.encodedDataLength);
      hop.finished = true;
    },
    "Network.loadingFailed": (event, context = pageContext) => {
      const hop = currentHop(event.requestId, context);
      if (hop) { hop.failed = true; hop.finished = true; } else protocolComplete = false;
    },
    "Network.webSocketCreated": (event, context = pageContext) => {
      scanRecord(event);
      if (typeof event.requestId !== "string") { protocolComplete = false; return; }
      const socketKey = scopedId(context, event.requestId);
      if (sockets.has(socketKey)) {
        protocolComplete = false;
        classify(event.url);
        return;
      }
      if (sockets.size >= MAX_REQUEST_HOPS) {
        truncated = true;
        protocolComplete = false;
        classify(event.url);
        return;
      }
      sockets.set(socketKey, {
        created: true, requestHandshake: false, responseHandshake: false,
        closed: false, errored: false,
      });
      classify(event.url);
    },
    "Network.webSocketWillSendHandshakeRequest": (event, context = pageContext) => {
      scanRecord(event);
      const socket = sockets.get(scopedId(context, event.requestId));
      if (!socket || socket.requestHandshake || socket.closed) { protocolComplete = false; return; }
      socket.requestHandshake = true;
    },
    "Network.webSocketHandshakeResponseReceived": (event, context = pageContext) => {
      scanRecord(event);
      const socket = sockets.get(scopedId(context, event.requestId));
      if (!socket || !socket.requestHandshake || socket.responseHandshake || socket.closed) {
        protocolComplete = false;
        return;
      }
      socket.responseHandshake = true;
    },
    "Network.webSocketFrameSent": (event, context = pageContext) => {
      scanRecord(event);
      const socket = sockets.get(scopedId(context, event.requestId));
      if (!socket?.responseHandshake || socket.closed) protocolComplete = false;
    },
    "Network.webSocketFrameReceived": (event, context = pageContext) => {
      scanRecord(event);
      const socket = sockets.get(scopedId(context, event.requestId));
      if (!socket?.responseHandshake || socket.closed) protocolComplete = false;
    },
    "Network.webSocketFrameError": (event, context = pageContext) => {
      scanRecord(event);
      const socket = sockets.get(scopedId(context, event.requestId));
      if (socket) socket.errored = true;
      protocolComplete = false;
    },
    "Network.webSocketClosed": (event, context = pageContext) => {
      scanRecord(event);
      const socket = sockets.get(scopedId(context, event.requestId));
      if (socket && !socket.closed) socket.closed = true; else protocolComplete = false;
    },
    "Network.eventSourceMessageReceived": (event, context = pageContext) => {
      scanRecord(event);
      eventSourceMessages = increment(eventSourceMessages);
      const eventSource = chains.get(scopedId(context, event.requestId))?.some(
        (hop) => hop.resourceType === "EventSource",
      );
      if (!eventSource) protocolComplete = false;
    },
    "Page.fileChooserOpened": (event) => {
      scanRecord(event);
      fileChoosers = increment(fileChoosers);
    },
  };
  const workerTypes = new Set(["worker", "shared_worker", "service_worker"]);
  const recordWorker = (targetInfo) => {
    if (!workerTypes.has(targetInfo?.type)) return undefined;
    if (typeof targetInfo.targetId !== "string" || !targetInfo.targetId) {
      protocolComplete = false;
      return undefined;
    }
    let worker = workers.get(targetInfo.targetId);
    if (!worker) {
      if (workers.size >= MAX_REQUEST_HOPS) {
        truncated = true;
        protocolComplete = false;
        return undefined;
      }
      worker = { instrumented: false, terminated: false };
      workers.set(targetInfo.targetId, worker);
    }
    return worker;
  };

  async function attach() {
    if (attached) return;
    for (const [event, listener] of Object.entries(listeners)) {
      cdp.on(event, (payload) => {
        eventCounts[event] = increment(eventCounts[event]);
        try { listener(payload ?? {}, pageContext); } catch { protocolComplete = false; }
      });
    }
    browserCdp.on("Browser.downloadWillBegin", (event) => {
      eventCounts["Browser.downloadWillBegin"] = increment(eventCounts["Browser.downloadWillBegin"]);
      downloads = increment(downloads);
      scanRecord(event);
    });
    browserCdp.on("Target.targetCreated", (event) => { recordWorker(event?.targetInfo); });
    browserCdp.on("Target.attachedToTarget", (event) => {
      const worker = recordWorker(event?.targetInfo);
      if (!worker) return;
      if (typeof event.sessionId !== "string" || !event.sessionId || worker.sessionId) {
        protocolComplete = false;
        return;
      }
      worker.sessionId = event.sessionId;
      workerSessions.set(event.sessionId, worker);
      const workerContext = Object.freeze({
        scope: `worker:${event.sessionId}`,
        source: "worker",
      });
      if (typeof browserCdp.onSessionEvent !== "function") {
        protocolComplete = false;
        return;
      }
      for (const [networkEvent, listener] of Object.entries(listeners)) {
        if (!networkEvent.startsWith("Network.")) continue;
        browserCdp.onSessionEvent(event.sessionId, networkEvent, (payload) => {
          eventCounts[networkEvent] = increment(eventCounts[networkEvent]);
          try { listener(payload ?? {}, workerContext); } catch { protocolComplete = false; }
        });
      }
      const operation = (async () => {
        try {
          await browserCdp.sendToSession(event.sessionId, "Network.enable");
          worker.instrumented = true;
        } catch {
          protocolComplete = false;
        } finally {
          try {
            await browserCdp.sendToSession(event.sessionId, "Runtime.runIfWaitingForDebugger");
          } catch {
            protocolComplete = false;
          }
        }
      })().finally(() => pendingWorkerOperations.delete(operation));
      pendingWorkerOperations.add(operation);
    });
    browserCdp.on("Target.detachedFromTarget", (event) => {
      const worker = workerSessions.get(event?.sessionId) ?? workers.get(event?.targetId);
      if (!worker) { protocolComplete = false; return; }
      worker.terminated = true;
      if (worker.sessionId) workerSessions.delete(worker.sessionId);
    });
    browserCdp.on("Target.targetDestroyed", (event) => {
      const worker = workers.get(event?.targetId);
      if (worker) worker.terminated = true;
    });
    await cdp.send("Network.enable");
    await cdp.send("Page.enable", { enableFileChooserOpenedEvent: true });
    await browserCdp.send("Browser.setDownloadBehavior", {
      behavior: "default", eventsEnabled: true,
    });
    await browserCdp.send("Target.setDiscoverTargets", { discover: true });
    await browserCdp.send("Target.setAutoAttach", {
      autoAttach: true, flatten: true, waitForDebuggerOnStart: true,
      filter: [
        { type: "worker", exclude: false },
        { type: "shared_worker", exclude: false },
        { type: "service_worker", exclude: false },
        { exclude: true },
      ],
    });
    attached = true;
  }

  function markNavigationStarted(identity) {
    navigationStarted = true;
    attachedBeforeNavigation = attached;
    if (performanceIdentity) {
      performanceNavigationMatched = identity?.navigationId === performanceIdentity.navigationId &&
        identity?.timeOrigin === performanceIdentity.timeOrigin;
      if (!performanceNavigationMatched) {
        performanceInvalid = true;
        longTaskObservationComplete = false;
      }
    }
  }
  function beginPerformanceNavigation(result) {
    const valid = !performanceIdentity && !navigationStarted &&
      typeof result?.navigationId === "string" && result.navigationId.length > 0 &&
      Number.isFinite(result.timeOrigin) && result.timeOrigin >= 0 &&
      result.timeOrigin <= Number.MAX_SAFE_INTEGER &&
      Array.isArray(result.supportedEntryTypes) && result.supportedEntryTypes.includes("longtask");
    if (!valid) {
      performanceInvalid = true;
      longTaskObservationComplete = false;
      return;
    }
    performanceIdentity = Object.freeze({
      navigationId: result.navigationId,
      timeOrigin: result.timeOrigin,
    });
    longTaskObservationComplete = true;
  }
  const matchesPerformanceIdentity = (value) => performanceIdentity &&
    value?.navigationId === performanceIdentity.navigationId &&
    value?.timeOrigin === performanceIdentity.timeOrigin;
  const validPerformanceNumber = (value) => Number.isFinite(value) && value >= 0 &&
    value <= Number.MAX_SAFE_INTEGER;
  function addActivityWindow(window) {
    if (!performanceInvalid && matchesPerformanceIdentity(window) &&
        validPerformanceNumber(window.start) && validPerformanceNumber(window.end) &&
        window.end >= window.start && windows.length < MAX_REQUEST_HOPS) {
      windows.push(Object.freeze({ start: window.start, end: window.end }));
    } else {
      if (windows.length >= MAX_REQUEST_HOPS) truncated = true;
      performanceInvalid = true;
      longTaskObservationComplete = false;
    }
  }
  // PerformanceEntry uses navigation-relative startTime and duration:
  // https://developer.mozilla.org/en-US/docs/Web/API/PerformanceEntry/startTime
  function recordLongTask(entry) {
    if (!performanceInvalid && matchesPerformanceIdentity(entry) &&
        validPerformanceNumber(entry.startTime) && validPerformanceNumber(entry.duration) &&
        entry.startTime + entry.duration <= Number.MAX_SAFE_INTEGER &&
        longTasks.length < MAX_REQUEST_HOPS) {
      longTasks.push(Object.freeze({ start: entry.startTime, duration: entry.duration }));
    } else {
      if (longTasks.length >= MAX_REQUEST_HOPS) truncated = true;
      performanceInvalid = true;
      longTaskObservationComplete = false;
    }
  }
  async function settle() {
    await Promise.allSettled([...pendingPayloads, ...pendingWorkerOperations]);
  }

  function snapshot() {
    const requests = [...chains.values()].flat().map((hop) => Object.freeze({
      cacheSource: hop.cacheSource,
      category: hop.category,
      complete: hop.hasRequest && hop.hasResponse && hop.finished && !hop.failed &&
        (!hop.expectsRequestExtra || hop.requestExtraReceived) &&
        (!hop.expectsResponseExtra || hop.responseExtraReceived),
      encodedBytes: hop.encodedBytes,
      method: hop.method,
      ...(hop.ranged ? { ranged: true } : {}),
      redirectIndex: hop.redirectIndex,
      resourceType: hop.resourceType,
      source: hop.source,
      status: hop.status,
    }));
    let attributedCount = 0;
    let maxLongTaskDuration = 0;
    for (const task of longTasks) {
      const end = task.start + task.duration;
      if (windows.some((window) => task.start < window.end && end > window.start)) {
        attributedCount += 1;
        if (task.duration > maxLongTaskDuration) maxLongTaskDuration = task.duration;
      }
    }
    const socketValues = [...sockets.values()];
    const socketComplete = socketValues.every((socket) =>
      socket.created && socket.requestHandshake && socket.responseHandshake &&
      socket.closed && !socket.errored);
    const navigationComplete = navigationStarted && attachedBeforeNavigation;
    const orphanExtraInfo = pendingExtraInfo > 0;
    const snapshotProtocolComplete = protocolComplete && !orphanExtraInfo && !truncated;
    const workerValues = [...workers.values()];
    const workerCoverageComplete = attached && pendingWorkerOperations.size === 0 &&
      workerValues.every((worker) => worker.instrumented && worker.terminated);
    const performanceComplete = longTaskObservationComplete && navigationStarted &&
      performanceNavigationMatched;
    const complete = attached && navigationComplete && snapshotProtocolComplete &&
      payloadInspectionComplete && workerCoverageComplete && performanceComplete &&
      socketComplete && requests.every((request) => request.complete);
    return Object.freeze({
      attachedBeforeNavigation,
      complete,
      protocolComplete: snapshotProtocolComplete,
      truncated,
      pendingExtraInfo,
      payloadInspectionComplete,
      workerCoverageComplete,
      workers: Object.freeze({
        discovered: workerValues.length,
        instrumented: workerValues.filter((worker) => worker.instrumented).length,
        terminated: workerValues.filter((worker) => worker.terminated).length,
      }),
      longTaskObservationComplete: performanceComplete,
      canaryDetected,
      unknownOriginDetected,
      eventSourceMessages,
      webSockets: Object.freeze({
        closed: eventCounts["Network.webSocketClosed"],
        created: eventCounts["Network.webSocketCreated"],
        frameErrors: eventCounts["Network.webSocketFrameError"],
        receivedFrames: eventCounts["Network.webSocketFrameReceived"],
        requestHandshakes: eventCounts["Network.webSocketWillSendHandshakeRequest"],
        responseHandshakes: eventCounts["Network.webSocketHandshakeResponseReceived"],
        sentFrames: eventCounts["Network.webSocketFrameSent"],
        tracked: sockets.size,
      }),
      downloads,
      fileChoosers,
      eventCounts: Object.freeze({ ...eventCounts }),
      longTasks: Object.freeze({
        count: attributedCount,
        maxDuration: maxLongTaskDuration,
        observed: longTasks.length,
      }),
      requests: Object.freeze(requests),
    });
  }

  return Object.freeze({
    attach, markNavigationStarted, beginPerformanceNavigation,
    addActivityWindow, recordLongTask, settle, snapshot,
  });
}
