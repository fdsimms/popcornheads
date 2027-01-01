import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { tmpdir } from "node:os";
import { brotliCompressSync, brotliDecompressSync } from "node:zlib";
import { Hono } from "hono";
import { afterAll, describe, expect, test } from "vitest";
import { serveSite } from "../src/site.ts";

// serveStatic takes a path from where the server was started.
const dir = mkdtempSync(join(tmpdir(), "site-"));
mkdirSync(join(dir, "assets"));
writeFileSync(join(dir, "index.html"), "<!doctype html>the page");
writeFileSync(join(dir, "assets", "here.js"), "1");
writeFileSync(join(dir, "assets", "here.js.br"), brotliCompressSync("1"));
const app = new Hono();
serveSite(app, relative(process.cwd(), dir));
afterAll(() => rmSync(dir, { recursive: true }));

describe("the built app", () => {
  test("any other address is the page", async () => {
    const res = await app.request("/shelf");
    expect(await res.text()).toContain("the page");
    // A browser asks for it again each time, or it would be yesterday's.
    expect(res.headers.get("cache-control")).toBe("no-cache");
  });
  test("a script comes squeezed to whoever can read that, and kept for just as long", async () => {
    const res = await app.request("/assets/here.js", { headers: { "Accept-Encoding": "gzip, br" } });
    expect([res.headers.get("content-encoding"), res.headers.get("vary"), res.headers.get("content-type"), res.headers.get("cache-control")]).toEqual(["br", "Accept-Encoding", "text/javascript; charset=utf-8", "public, max-age=31536000, immutable"]);
    expect(brotliDecompressSync(Buffer.from(await res.arrayBuffer())).toString()).toBe("1");
    expect((await app.request("/assets/here.js")).headers.get("content-encoding")).toBeNull();
  });
  test("a script that isn't here fails, and isn't the page", async () => {
    expect((await app.request("/assets/here.js")).status).toBe(200);
    const gone = await app.request("/assets/gone.js");
    expect([gone.status, gone.headers.get("cache-control")]).toEqual([404, "no-cache"]);
  });
});
