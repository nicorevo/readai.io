// ai-generated: Codex | human-reviewed: yes | date: 2026-07-22
export const PWA_CACHE_PREFIX = "ai-markdown-viewer-cache-";
export const PRODUCTION_ASSETS_TO_CACHE = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
] as const;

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
