import { serveStatic } from "@hono/node-server/serve-static";
import type { Hono } from "hono";

/**
 * The built app itself. Every address that isn't a file is the app, which reads it to pick the screen. Not one under
 * /assets/: a script or stylesheet that isn't here (another version's, while a new one goes online) has to fail. The page
 * in its place left a phone on a white screen, and a browser's own copy of the app kept it (web/public/sw.js).
 */
export function serveSite(app: Hono<any, any, any>, root: string) {
  // Each file is there squeezed as well (vite.config.ts), for whoever can read that.
  const files = { root, precompressed: true };
  app.use("/*", async (c, next) => {
    await next();
    c.header("Cache-Control", c.res.ok && c.req.path.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache");
  });
  app.use("/*", serveStatic(files));
  app.get("/assets/*", (c) => c.text("Not found", 404));
  app.get("/*", serveStatic({ ...files, path: "index.html" }));
}
