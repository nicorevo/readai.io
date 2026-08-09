// ai-generated: Codex | human-reviewed: yes | date: 2026-08-02
import { defineConfig, type Plugin } from "vite";
import { resolve } from "path";
import { LEGACY_SERVICE_WORKER_URLS } from "./src/lib/serviceWorkerContract";
import { validatedTemplatePlugin } from "./build/validatedTemplatePlugin";

function legacyServiceWorkerAliases(): Plugin {
  const source = `// ai-generated: Codex | human-reviewed: yes | date: 2026-08-02
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
`;
  return {
    name: "legacy-service-worker-aliases",
    generateBundle() {
      for (const url of LEGACY_SERVICE_WORKER_URLS) {
        this.emitFile({
          type: "asset",
          fileName: url.slice(1),
          source,
        });
      }
    },
  };
}

export default defineConfig({
  plugins: [validatedTemplatePlugin(), legacyServiceWorkerAliases()],
  server: {
    port: 5173,
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        sw: resolve(__dirname, "src/sw.ts"),
      },
      output: {
        entryFileNames: ({ name }) => name === "sw"
          ? "sw.js"
          : "assets/[name]-[hash].js",
      },
    },
  },
  resolve: {
    alias: {
      "@": resolve(__dirname, "src"),
    },
  },
});
