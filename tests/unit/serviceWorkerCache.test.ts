// ai-generated: Codex | human-reviewed: yes | date: 2026-07-25
import { describe, expect, it, vi } from "vitest";
import {
  PRODUCTION_ASSETS_TO_CACHE,
  PWA_RUNTIME_CACHE_NAME,
  type ClaimableClients,
  activatePwa,
  deleteOutdatedPwaCaches,
  respondWithPwaCache,
} from "../../src/lib/pwaCache";

describe("PRODUCTION_ASSETS_TO_CACHE", () => {
  it("contains only public production URLs", () => {
    expect(PRODUCTION_ASSETS_TO_CACHE).not.toContainEqual(
      expect.stringMatching(/^\/src\//),
    );
  });
});

describe("deleteOutdatedPwaCaches", () => {
  it("deletes only outdated READAI.IO caches", async () => {
    const deleteCache = vi.fn().mockResolvedValue(true);
    const storage = {
      keys: vi.fn().mockResolvedValue([
        "ai-markdown-viewer-cache-v1",
        "ai-markdown-viewer-cache-v2",
        "webllm/model-cache",
        "unrelated-cache",
      ]),
      delete: deleteCache,
    } as unknown as CacheStorage;

    await deleteOutdatedPwaCaches(storage, "ai-markdown-viewer-cache-v2");

    expect(deleteCache).toHaveBeenCalledOnce();
    expect(deleteCache).toHaveBeenCalledWith("ai-markdown-viewer-cache-v1");
    expect(PWA_RUNTIME_CACHE_NAME).not.toMatch(/^ai-markdown-viewer-cache-/);
  });
});

describe("activatePwa", () => {
  it("waits for cache cleanup and claims first-navigation clients", async () => {
    let finishClaim!: () => void;
    const claim = vi.fn(
      () => new Promise<void>((resolve) => (finishClaim = resolve)),
    );
    let finishDelete!: (deleted: boolean) => void;
    const deleteCache = vi.fn(
      () => new Promise<boolean>((resolve) => (finishDelete = resolve)),
    );
    const storage = {
      keys: vi.fn().mockResolvedValue(["ai-markdown-viewer-cache-v1"]),
      delete: deleteCache,
    } as unknown as CacheStorage;
    let activated = false;

    const activation = activatePwa(
      storage,
      { claim } as ClaimableClients,
      "ai-markdown-viewer-cache-v2",
    ).then(() => {
      activated = true;
    });
    await vi.waitFor(() => expect(claim).toHaveBeenCalledOnce());
    expect(activated).toBe(false);

    finishClaim();
    await Promise.resolve();
    expect(activated).toBe(false);

    finishDelete(true);
    await activation;

    expect(storage.delete).toHaveBeenCalledWith("ai-markdown-viewer-cache-v1");
    expect(activated).toBe(true);
  });
});

describe("respondWithPwaCache", () => {
  it("prefers the network for navigation instead of serving a stale app shell", async () => {
    const stale = new Response("stale");
    const fresh = new Response("fresh");
    const put = vi.fn().mockResolvedValue(undefined);
    const storage = {
      match: vi.fn().mockResolvedValue(stale),
      open: vi.fn().mockResolvedValue({ put }),
    } as unknown as CacheStorage;
    const request = { mode: "navigate", url: "https://example.test/" } as Request;
    const fetcher = vi.fn().mockResolvedValue(fresh);

    const response = await respondWithPwaCache(request, storage, "pwa-v3", fetcher);

    expect(await response.text()).toBe("fresh");
    expect(fetcher).toHaveBeenCalledWith(request);
    expect(put).toHaveBeenCalledOnce();
  });

  it("falls back to the cached shell when navigation is offline", async () => {
    const cached = new Response("offline");
    const storage = {
      match: vi.fn().mockResolvedValue(cached),
      open: vi.fn(),
    } as unknown as CacheStorage;
    const request = { mode: "navigate", url: "https://example.test/" } as Request;

    const response = await respondWithPwaCache(
      request,
      storage,
      "pwa-v3",
      vi.fn().mockRejectedValue(new TypeError("offline")),
    );

    expect(response).toBe(cached);
  });

  it("returns a fresh navigation when updating the offline cache fails", async () => {
    const fresh = new Response("fresh");
    const storage = {
      open: vi.fn().mockResolvedValue({
        put: vi.fn().mockRejectedValue(new DOMException("quota", "QuotaExceededError")),
      }),
    } as unknown as CacheStorage;
    const request = { mode: "navigate" } as Request;

    const response = await respondWithPwaCache(
      request,
      storage,
      "pwa-v3",
      vi.fn().mockResolvedValue(fresh),
    );

    expect(await response.text()).toBe("fresh");
  });

  it("runtime-caches a same-origin script for offline reloads", async () => {
    const put = vi.fn().mockResolvedValue(undefined);
    const storage = {
      open: vi.fn().mockResolvedValue({ match: vi.fn().mockResolvedValue(undefined), put }),
    } as unknown as CacheStorage;
    const request = {
      destination: "script",
      method: "GET",
      mode: "cors",
      url: "https://app.test/assets/main.js",
    } as Request;

    const response = await respondWithPwaCache(
      request,
      storage,
      "pwa-v3",
      vi.fn().mockResolvedValue(new Response("app")),
      "https://app.test",
      PWA_RUNTIME_CACHE_NAME,
    );

    expect(await response.text()).toBe("app");
    expect(storage.open).toHaveBeenCalledWith(PWA_RUNTIME_CACHE_NAME);
    expect(put).toHaveBeenCalledOnce();
  });

  it("does not cache cross-origin model responses", async () => {
    const put = vi.fn();
    const storage = {
      match: vi.fn().mockResolvedValue(undefined),
      open: vi.fn().mockResolvedValue({ put }),
    } as unknown as CacheStorage;
    const request = {
      destination: "",
      method: "GET",
      mode: "cors",
      url: "https://models.test/model.bin",
    } as Request;

    await respondWithPwaCache(
      request,
      storage,
      "pwa-v3",
      vi.fn().mockResolvedValue(new Response("model")),
      "https://app.test",
    );

    expect(put).not.toHaveBeenCalled();
  });

  it("does not serve cross-origin model responses from unrelated caches", async () => {
    const cachedModel = new Response("stale-model");
    const freshModel = new Response("fresh-model");
    const storage = {
      match: vi.fn().mockResolvedValue(cachedModel),
      open: vi.fn(),
    } as unknown as CacheStorage;
    const request = {
      destination: "",
      method: "GET",
      mode: "cors",
      url: "https://models.test/model.bin",
    } as Request;

    const response = await respondWithPwaCache(
      request,
      storage,
      "pwa-v3",
      vi.fn().mockResolvedValue(freshModel),
      "https://app.test",
      PWA_RUNTIME_CACHE_NAME,
    );

    expect(await response.text()).toBe("fresh-model");
  });
});
