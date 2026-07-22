// ai-generated: Codex | human-reviewed: yes | date: 2026-07-22
export type WebGpuCapability = { supported: boolean };

export function detectWebGpu(browser: object = navigator): WebGpuCapability {
  return { supported: "gpu" in browser };
}
