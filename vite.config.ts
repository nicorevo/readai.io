// ai-generated: Codex | human-reviewed: yes | date: 2026-07-22
import { defineConfig } from "vite";
import { resolve } from "path";

export default defineConfig({
  server: {
    port: 5173,
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
      },
    },
  },
  resolve: {
    alias: {
      "@": resolve(__dirname, "src"),
    },
  },
  worker: {
    rollupOptions: {
      output: {
        entryFileNames: "[name]-[hash].js",
      },
    },
  },
});
