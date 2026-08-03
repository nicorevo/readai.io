// ai-generated: Codex | human-reviewed: yes | date: 2026-07-25
export const PWA_CACHE_PREFIX = "ai-markdown-viewer-cache-";
export const PWA_RUNTIME_CACHE_NAME = "ai-markdown-viewer-runtime-assets";
export const PRODUCTION_ASSETS_TO_CACHE = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
] as const;
const STATIC_ASSET_DESTINATIONS: ReadonlySet<RequestDestination> = new Set([
  "font", "image", "manifest", "script", "style", "worker",
]);

export type ClaimableClients = {
  claim(): Promise<void>;
};

export async function deleteOutdatedPwaCaches(
  storage: CacheStorage,
  activeCacheName: string,
): Promise<void> {
  const cacheNames = await storage.keys();
  const outdatedNames = cacheNames.filter(
    (name) => name.startsWith(PWA_CACHE_PREFIX) && name !== activeCacheName,
  );

  await Promise.all(outdatedNames.map((name) => storage.delete(name)));
}

export async function activatePwa(
  storage: CacheStorage,
  clients: ClaimableClients,
  activeCacheName: string,
): Promise<void> {
  await Promise.all([
    deleteOutdatedPwaCaches(storage, activeCacheName),
    clients.claim(),
  ]);
}

export async function respondWithPwaCache(
  request: Request,
  storage: CacheStorage,
  activeCacheName: string,
  fetcher: (request: Request) => Promise<Response>,
  applicationOrigin?: string,
  runtimeCacheName: string = activeCacheName,
): Promise<Response> {
  if (request.mode === "navigate") {
    try {
      const response = await fetcher(request);
      if (response.ok) {
        try {
          const cache = await storage.open(activeCacheName);
          await cache.put(request, response.clone());
        } catch {
          // Navigation remains available when optional offline caching is unavailable.
        }
      }
      return response;
    } catch (error) {
      const cached = await storage.match(request);
      if (cached) return cached;
      throw error;
    }
  }

  const isRuntimeAsset =
    request.method === "GET" &&
    STATIC_ASSET_DESTINATIONS.has(request.destination) &&
    applicationOrigin &&
    new URL(request.url).origin === applicationOrigin;
  if (!isRuntimeAsset) return fetcher(request);

  let runtimeCache: Cache | undefined;
  try {
    runtimeCache = await storage.open(runtimeCacheName);
    const cached = await runtimeCache.match(request);
    if (cached) return cached;
  } catch {
    // A cache read failure must not block the network response.
  }

  const response = await fetcher(request);
  if (response.ok) {
    try {
      runtimeCache ??= await storage.open(runtimeCacheName);
      await runtimeCache.put(request, response.clone());
    } catch {
      // Static assets remain available online when optional caching is unavailable.
    }
  }
  return response;
}
