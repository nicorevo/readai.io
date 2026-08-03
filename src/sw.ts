// ai-generated: Codex | human-reviewed: yes | date: 2026-07-25
import { ServiceWorkerMLCEngineHandler } from "@mlc-ai/web-llm";
import {
  PRODUCTION_ASSETS_TO_CACHE,
  PWA_RUNTIME_CACHE_NAME,
  type ClaimableClients,
  activatePwa,
  respondWithPwaCache,
} from "./lib/pwaCache";
import {
  type CapabilityMessageEvent,
  handleCapabilityRequest,
  handleModelResetRequest,
} from "./llm/protocol";
import { detectWebGpu } from "./llm/webLlmClient";

const BUILD_ID = import.meta.env.VITE_BUILD_ID || "production";
const CACHE_NAME = `ai-markdown-viewer-cache-v3-${BUILD_ID}`;
self.addEventListener("install", (event: any) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(PRODUCTION_ASSETS_TO_CACHE);
      await (self as unknown as { skipWaiting(): Promise<void> }).skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event: any) => {
  const clients = (self as unknown as { clients: ClaimableClients }).clients;
  event.waitUntil(activatePwa(caches, clients, CACHE_NAME));
});

self.addEventListener("fetch", (event: any) => {
  event.respondWith(respondWithPwaCache(
    event.request,
    caches,
    CACHE_NAME,
    fetch,
    self.location.origin,
    PWA_RUNTIME_CACHE_NAME,
  ));
});

let modelHandler: ServiceWorkerMLCEngineHandler;
self.addEventListener("message", (event: MessageEvent<unknown>) => {
  const workerEvent = event as unknown as CapabilityMessageEvent;
  if (handleCapabilityRequest(
    workerEvent,
    async () => (await detectWebGpu(self.navigator)).supported,
  )) return;
  handleModelResetRequest(workerEvent, async () => {
    await modelHandler.engine.unload();
    modelHandler.modelId = undefined;
    modelHandler.chatOpts = undefined;
  });
});

// The constructor registers WebLLM's listener after the capability router.
modelHandler = new ServiceWorkerMLCEngineHandler();
