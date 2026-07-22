// ai-generated: Codex | human-reviewed: yes | date: 2026-07-22
import { describe, expect, it, vi } from "vitest";
import {
  PRODUCTION_ASSETS_TO_CACHE,
  deleteOutdatedPwaCaches,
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
  });
});
