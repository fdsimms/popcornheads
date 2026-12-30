import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { RELOAD } from "./shared/reload.ts";

// The server serves the built app itself, so both share one address. While developing, Vite hands /api and
// /calendar to the server on 8787.
const api = { target: "http://localhost:8787", changeOrigin: false };
export default defineConfig({
  root: "web",
  plugins: [react(), { name: "reload", transformIndexHtml: () => [{ tag: "script", children: RELOAD, injectTo: "head-prepend" }] }],
  build: { outDir: "../dist", emptyOutDir: true },
  server: { port: 5173, proxy: { "/api": api, "/calendar": api } },
  // The usual 5 seconds is too little on a busy CI runner for a test that takes 2 here, and one that ran out has stopped a deploy.
  test: { root: ".", include: ["server/test/**/*.test.ts"], environment: "node", testTimeout: 30_000 },
});
