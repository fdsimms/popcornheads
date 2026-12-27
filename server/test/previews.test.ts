import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { gzipSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mayConnect } from "../src/addresses.ts";
import { type Get, get, getWith, looksAt, measure, readPage } from "../src/previews.ts";
import { besideLink, firstLink } from "../../shared/links.ts";
import { PNG } from "./madeUp.ts";

const page = (head: string) => `<!doctype html><html><head>${head}</head><body><p>words</p></body></html>`;

describe("what a page says it is", () => {
  const read = (head: string) => readPage(page(head), "https://www.example.com/a/b?c=1");
  it("is what it has for showing it somewhere else, and the site is its address, whatever it calls itself", () => {
    expect(read(`<meta property="og:title" content="A night at a motel"><meta content='The Motel News' property='og:site_name'><meta property=og:image content=/pic.jpg><title>Something longer</title>`)).toEqual({ title: "A night at a motel", site: "example.com", picture: "https://www.example.com/pic.jpg" });
    expect(read(`<meta name="twitter:title" content="Short"><meta name="twitter:image" content="https://cdn.example/x.png?a=1&amp;b=2">`)).toEqual({ title: "Short", site: "example.com", picture: "https://cdn.example/x.png?a=1&b=2" });
  });
  it("is its title when that's all there is, and nothing without one", () => {
    expect(read("<title>\n  Tom &amp; Olive&#39;s &#x1F37F; page\u202e </title>")).toEqual({ title: "Tom & Olive's 🍿 page", site: "example.com", picture: null });
    expect(read(`<meta property="og:image" content="x.jpg">`)).toBeNull();
  });
  it("doesn't take long, even for a page that's written to", () => {
    const start = performance.now();
    for (const x of ["<meta ", '<meta "', "<meta a='", "<title ", "<title><", `<meta ${"a".repeat(3000)}>`, "&#", `<meta property="og:title" content="${"&#x".repeat(900)}">`]) readPage(x.repeat(Math.ceil(768_000 / x.length)), "https://example.com/");
    expect(performance.now() - start).toBeLessThan(3000);
  });
  it("is cut off when it goes on, and can't put anything on the page", () => {
    expect(read(`<title>${"long ".repeat(100)}</title>`)!.title).toMatch(/^long .*…$/);
    expect(read(`<title>${"long ".repeat(100)}</title>`)!.title.length).toBeLessThanOrEqual(160);
    // It's only ever drawn as words. An address that isn't one of a page is refused when it's asked for.
    expect(read(`<meta property="og:title" content="a > b"><meta property="og:image" content="javascript:alert(1)">`)).toMatchObject({ title: "a > b", picture: "javascript:alert(1)" });
  });
});

it("knows a picture by what's in it", () => {
  expect(measure(PNG)).toEqual({ type: "image/png", w: 600, h: 300 });
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 1, 0xff, 0xc2, 0, 8, 8, 1, 44, 2, 88, 1]), Buffer.alloc(20)]);
  expect(measure(jpeg)).toEqual({ type: "image/jpeg", w: 600, h: 300 });
  const webp = Buffer.concat([Buffer.from("RIFF____WEBPVP8X"), Buffer.from([10, 0, 0, 0, 0, 0, 0, 0, 87, 2, 0, 43, 1, 0])]);
  expect(measure(webp)).toEqual({ type: "image/webp", w: 600, h: 300 });
  for (const x of ["<svg xmlns='http://www.w3.org/2000/svg' width='600' height='300'>", "GIF89a and the rest of it, which moves", ""]) expect(measure(Buffer.from(x))).toBeNull();
});

it("leaves a link out of the words when it's at either end", () => {
  expect(["https://example.com/a", "There's a real one https://example.com/a", "https://example.com/a is real", "I saw https://example.com/a yesterday"].map(besideLink)).toEqual(["", "There's a real one", "is real", "I saw https://example.com/a yesterday"]);
  expect(besideLink("https://example.com/a and https://example.com/b")).toBe("and https://example.com/b");
  expect([firstLink("see www.example.com."), firstLink("nothing")]).toEqual(["https://www.example.com", undefined]);
});

describe("looking at one", () => {
  const seen: string[] = [];
  let at = "";
  const server = createServer((req, res) => {
    seen.push(`${req.url} ${req.headers["user-agent"]}`);
    const answers: Record<string, () => void> = {
      "/page": () => res.setHeader("content-type", "text/html; charset=utf-8").end(page(`<title>Here</title><meta property="og:image" content="/pic">`)),
      "/pic": () => res.setHeader("content-type", "image/png").end(PNG),
      "/moved": () => res.writeHead(302, { location: "/page" }).end(),
      "/round": () => res.writeHead(302, { location: "/round" }).end(),
      "/inside": () => res.writeHead(302, { location: "http://169.254.169.254/latest/meta-data/" }).end(),
      "/packed": () => res.writeHead(200, { "content-type": "text/html", "content-encoding": "gzip" }).end(gzipSync(page("<title>Packed</title>"))),
      "/old": () => res.setHeader("content-type", "text/html; charset=iso-8859-1").end(Buffer.from(page("<title>Caf\u00e9</title>"), "latin1")),
      "/icon": () => res.setHeader("content-type", "text/html").end(page(`<title>Small</title><meta property="og:image" content="/dot">`)),
      "/dot": () => res.end(Buffer.concat([PNG.subarray(0, 16), Buffer.from([0, 0, 0, 16, 0, 0, 0, 16]), Buffer.alloc(20)])),
      "/huge": () => res.setHeader("content-type", "text/html").end(page("<title>Huge</title>") + "x".repeat(3_000_000)),
      "/hugepic": () => res.setHeader("content-type", "text/html").end(page(`<title>Big picture</title><meta property="og:image" content="/toobig">`)),
      "/toobig": () => res.end(Buffer.concat([PNG, Buffer.alloc(3_000_000)])),
      "/file": () => res.setHeader("content-type", "application/pdf").end("%PDF"),
    };
    (answers[req.url!] ?? (() => res.writeHead(404).end()))();
  });
  beforeAll(async () => {
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    at = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => (server.closeAllConnections(), void server.close()));
  /** This computer is allowed here, and nothing else that's private. */
  const here: Get = (...x) => getWith((u) => u.origin === at || mayConnect(u), ((_h: string, _o: unknown, done: (e: Error) => void) => done(new Error("no names here"))) as never)(...x);
  const look = (path: string) => looksAt(here)(at + path);

  it("finds the title and the picture, after it has moved too", async () => {
    for (const path of ["/page", "/moved"]) expect(await look(path)).toMatchObject({ title: "Here", site: "127.0.0.1", picture: { w: 600, h: 300 } });
    // What it says about itself is what it is, and not whose.
    expect(new Set(seen.map((x) => x.slice(x.indexOf(" ") + 1)))).toEqual(new Set(["TVAndGameTracker/1.0 (link preview bot)"]));
  });
  it("reads one that's packed, or written the old way, or that goes on forever", async () => {
    expect([(await look("/packed"))!.title, (await look("/old"))!.title, (await look("/huge"))!.title]).toEqual(["Packed", "Café", "Huge"]);
  });
  it("asks YouTube the way it wants to be asked, and shows a video without the black around it", async () => {
    const asked: string[] = [], tall = Buffer.concat([PNG.subarray(0, 16), Buffer.from([0, 0, 1, 224, 0, 0, 1, 104]), Buffer.alloc(20)]);
    const theirs: Get = async (url) => (asked.push(url), url.includes("oembed") ? { url, type: "application/json", bytes: Buffer.from(JSON.stringify({ title: "Popcorn & you", thumbnail_url: "https://i.ytimg.com/vi/x/hqdefault.jpg" })) } : { url, type: "image/jpeg", bytes: tall });
    expect(await looksAt(theirs)("https://youtu.be/x?t=5")).toMatchObject({ title: "Popcorn & you", site: "youtu.be", picture: { w: 480, h: 270 } });
    expect(asked).toEqual(["https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fyoutu.be%2Fx%3Ft%3D5", "https://i.ytimg.com/vi/x/hqdefault.jpg"]);
    // Something there that isn't a video is a page like any other.
    const page404: Get = async (url) => (url.includes("oembed") ? null : { url, type: "text/html", bytes: Buffer.from(page("<title>A channel</title>")) });
    expect(await looksAt(page404)("https://www.youtube.com/@someone")).toMatchObject({ title: "A channel", site: "youtube.com" });
  });
  it("leaves out a picture that's too small or too big", async () => {
    expect([await look("/icon"), await look("/hugepic")]).toEqual([{ title: "Small", site: "127.0.0.1", picture: null }, { title: "Big picture", site: "127.0.0.1", picture: null }]);
  });
  it("has nothing for what isn't a page, or isn't there, or goes in circles", async () => {
    expect([await look("/file"), await look("/gone"), await look("/round")]).toEqual([null, null, null]);
  });
  it("never goes anywhere private, whatever sends it there", async () => {
    expect(await look("/inside")).toBeNull();
    const n = seen.length;
    // The real one won't come here at all, by address or by name.
    expect([await get(`${at}/page`, 1000, false), await get("http://[::1]/", 1000, false), await get("http://10.0.0.1/", 1000, false), await get("ftp://example.com/", 1000, false)]).toEqual([null, null, null, null]);
    await expect(get("http://localhost/page", 1000, false)).rejects.toThrow("private address");
    expect(seen.length).toBe(n);
  });
});
