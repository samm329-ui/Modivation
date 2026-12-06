import { defineConfig } from "vite";

export default defineConfig({
  // Static SPA build — deploy as-is to Vercel (see vercel.json / docs/DEPLOYMENT.md).
  build: {
    target: "es2020",
    sourcemap: false,
    chunkSizeWarningLimit: 1500,
  },
  server: {
    host: true,
  },
});
