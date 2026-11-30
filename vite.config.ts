import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  // `npm run build:demo`: frontend only, data kept in the browser (src/client/localApi.ts).
  const demo = mode === "demo";
  return {
    plugins: [react()],
    root: "src/client",
    // The demo is served by GitHub Pages at /<repo>/. Override with DEMO_BASE.
    base: demo ? (process.env.DEMO_BASE ?? "/fw-drawing-tool/") : "/",
    define: demo ? { "import.meta.env.VITE_DEMO": "true" } : {},
    build: { outDir: demo ? "../../dist/demo" : "../../dist/client", emptyOutDir: true },
    server: { proxy: { "/api/": "http://localhost:8787" } },
  };
});
