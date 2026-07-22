// ai-generated: Codex | human-reviewed: yes | date: 2026-07-22
import { ServiceWorkerMLCEngineHandler } from "@mlc-ai/web-llm";
import {
  PRODUCTION_ASSETS_TO_CACHE,
  deleteOutdatedPwaCaches,
} from "./lib/pwaCache";
import {
  type CapabilityMessageEvent,
  handleCapabilityRequest,
} from "./llm/protocol";
import { detectWebGpu } from "./llm/webLlmClient";

const CACHE_NAME = "ai-markdown-viewer-cache-v2";
self.addEventListener("install", (event: any) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(PRODUCTION_ASSETS_TO_CACHE);
    })()
  );
});

self.addEventListener("activate", (event: any) => {
  event.waitUntil(deleteOutdatedPwaCaches(caches, CACHE_NAME));
});

self.addEventListener("fetch", (event: any) => {
  event.respondWith(
    caches.match(event.request).then((response) => {
      if (response) {
        return response;
      }
      return fetch(event.request);
    })
  );
});

self.addEventListener("message", (event: MessageEvent<unknown>) => {
  handleCapabilityRequest(
    event as CapabilityMessageEvent,
    detectWebGpu(self.navigator).supported,
  );
});

// The constructor registers WebLLM's listener after the capability router.
new ServiceWorkerMLCEngineHandler();
