import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { RELOAD } from "./shared/reload.ts";

// The server serves the built app itself, so both share one address. While developing, Vite hands /api and
// /calendar to the server on 8787.
const api = { target: "http://localhost:8787", changeOrigin: false };
/** Puts each file there squeezed as well, for the server to send (server/src/site.ts). Squeezing it on the way out, as Fly does, is quick and leaves it half as big again. */
function squeeze(dir: string) {
  for (const f of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!f.isFile() || !/\.(js|css|html|svg)$/.test(f.name)) continue;
    const at = join(f.parentPath, f.name), all = readFileSync(at);
    if (all.length < 1000) continue;
    writeFileSync(`${at}.br`, brotliCompressSync(all, { params: { [constants.BROTLI_PARAM_SIZE_HINT]: all.length } }));
    writeFileSync(`${at}.gz`, gzipSync(all, { level: 9 }));
  }
}
export default defineConfig({
  root: "web",
  plugins: [react(), { name: "reload", transformIndexHtml: () => [{ tag: "script", children: RELOAD, injectTo: "head-prepend" }] }, { name: "squeeze", apply: "build", closeBundle: () => squeeze("dist") }],
  build: { outDir: "../dist", emptyOutDir: true },
  server: { port: 5173, proxy: { "/api": api, "/calendar": api } },
  // The usual 5 seconds is too little on a busy CI runner for a test that takes 2 here, and one that ran out has stopped a deploy.
  test: { root: ".", include: ["server/test/**/*.test.ts"], environment: "node", testTimeout: 30_000 },
});
