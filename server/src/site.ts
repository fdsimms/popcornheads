import { serveStatic } from "@hono/node-server/serve-static";
import type { Hono } from "hono";

/**
 * The built app itself. Every address that isn't a file is the app, which reads it to pick the screen. Not one under
 * /assets/: a script or stylesheet that isn't here (another version's, while a new one goes online) has to fail. The page
 * in its place left a phone on a white screen, and a browser's own copy of the app kept it (web/public/sw.js).
 */
export function serveSite(app: Hono<any, any, any>, root: string) {
  app.use("/*", serveStatic({ root, onFound: (file, c) => c.header("Cache-Control", file.includes("/assets/") ? "public, max-age=31536000, immutable" : "no-cache") }));
  app.get("/assets/*", (c) => c.text("Not found", 404));
  app.get("/*", serveStatic({ root, path: "index.html" }));
}
