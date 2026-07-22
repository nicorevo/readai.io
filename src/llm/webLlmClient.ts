// ai-generated: Codex | human-reviewed: yes | date: 2026-07-22
export type WebGpuCapability = { supported: boolean };

type WebGpuProvider = {
  gpu?: {
    requestAdapter(): Promise<unknown | null>;
  };
};

export async function detectWebGpu(
  browser: object = navigator,
): Promise<WebGpuCapability> {
  const gpu = "gpu" in browser ? (browser as WebGpuProvider).gpu : undefined;
  if (!gpu || typeof gpu.requestAdapter !== "function") {
    return { supported: false };
  }

  try {
    return { supported: Boolean(await gpu.requestAdapter()) };
  } catch {
    return { supported: false };
  }
}
