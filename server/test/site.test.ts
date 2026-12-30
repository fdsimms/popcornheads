import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { tmpdir } from "node:os";
import { Hono } from "hono";
import { afterAll, describe, expect, test } from "vitest";
import { serveSite } from "../src/site.ts";

// serveStatic takes a path from where the server was started.
const dir = mkdtempSync(join(tmpdir(), "site-"));
mkdirSync(join(dir, "assets"));
writeFileSync(join(dir, "index.html"), "<!doctype html>the page");
writeFileSync(join(dir, "assets", "here.js"), "1");
const app = new Hono();
serveSite(app, relative(process.cwd(), dir));
afterAll(() => rmSync(dir, { recursive: true }));

describe("the built app", () => {
  test("any other address is the page", async () => {
    expect(await (await app.request("/shelf")).text()).toContain("the page");
  });
  test("a script that isn't here fails, and isn't the page", async () => {
    expect((await app.request("/assets/here.js")).status).toBe(200);
    expect((await app.request("/assets/gone.js")).status).toBe(404);
  });
});
