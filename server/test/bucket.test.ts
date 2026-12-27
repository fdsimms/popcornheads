import { type IncomingMessage, createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable, PassThrough } from "node:stream";
import { afterEach, describe, expect, it } from "vitest";
import { bucket, keysIn, placeIn, readList, signed } from "../src/bucket.ts";
import { diskFiles, movedOver } from "../src/files.ts";

// Amazon's own examples: https://docs.aws.amazon.com/AmazonS3/latest/API/sig-v4-header-based-auth.html
const THEIRS = { id: "AKIAIOSFODNN7EXAMPLE", secret: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY", region: "us-east-1" };
const NOTHING = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
const at = new Date("2013-05-24T00:00:00Z"), host = "examplebucket.s3.amazonaws.com";

describe("a signature", () => {
  it("is what Amazon says it is for getting something", () => {
    const h = signed(THEIRS, at, "GET", host, "/test.txt", [], { range: "bytes=0-9" }, NOTHING);
    expect(h.authorization).toBe("AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request,SignedHeaders=host;range;x-amz-content-sha256;x-amz-date,Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41");
  });
  it("is what Amazon says it is for a list", () => {
    const h = signed(THEIRS, at, "GET", host, "/", [["max-keys", "2"], ["prefix", "J"]], {}, NOTHING);
    expect(h.authorization).toContain("Signature=34b48302e7b5fa45bde8084f4b7868a86f0a534bc59db6670ed5711ef69dc6f7");
  });
});

it("is only there when all of its settings are", () => {
  const env = { AWS_ENDPOINT_URL_S3: "https://fly.storage.tigris.dev", BUCKET_NAME: "pictures", AWS_ACCESS_KEY_ID: "a", AWS_SECRET_ACCESS_KEY: "b" };
  expect(keysIn(env)).toMatchObject({ bucket: "pictures", region: "auto" });
  expect(keysIn({ ...env, BUCKET_NAME: undefined })).toBeNull();
  expect(placeIn(keysIn(env)!)).toEqual({ origin: "https://pictures.fly.storage.tigris.dev", path: "" });
});

const close: (() => void)[] = [];
afterEach(() => close.splice(0).forEach((x) => x()));
const old = new Date("2026-12-01T00:00:00Z"), now = new Date("2026-12-20T00:00:00Z");

/** As much of S3 as this uses, on this computer, two names to a page. */
async function storage() {
  const all = new Map<string, { bytes: Buffer; at: Date }>();
  const read = async (r: IncomingMessage) => Buffer.concat(await r.toArray());
  const server = createServer(async (req, res) => {
    const url = new URL(req.url!, "http://x"), name = url.pathname.slice("/pictures/".length);
    if (!req.headers.authorization?.includes("Credential=me/")) return void res.writeHead(403).end("<Error><Code>AccessDenied</Code></Error>");
    if (req.method === "PUT") {
      const bytes = await read(req).catch(() => null);
      // One that stops early isn't kept.
      if (bytes?.length === Number(req.headers["content-length"])) all.set(name, { bytes, at: now });
      return void res.end();
    }
    if (req.method === "DELETE") return void (all.delete(name), res.writeHead(204).end());
    if (!name) {
      const names = [...all.keys()].sort(), from = Number(url.searchParams.get("continuation-token")?.slice(2) ?? 0), page = names.slice(from, from + 2), more = from + 2 < names.length;
      return void res.end(`<R><IsTruncated>${more}</IsTruncated>${page.map((n) => `<Contents><Key>${n}</Key><LastModified>${all.get(n)!.at.toISOString()}</LastModified></Contents>`).join("")}${more ? `<NextContinuationToken>&amp;=${from + 2}</NextContinuationToken>` : ""}</R>`);
    }
    const got = all.get(name)?.bytes, [, a, b] = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? "") ?? [];
    if (!got) return void res.writeHead(404).end("<Error><Code>NoSuchKey</Code></Error>");
    const some = a ? got.subarray(+a, b ? +b + 1 : undefined) : got;
    res.writeHead(a ? 206 : 200, { "content-length": some.length, ...(a && { "content-range": `bytes ${a}-${+a + some.length - 1}/${got.length}` }) }).end(req.method === "HEAD" ? undefined : some);
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  close.push(() => (server.closeAllConnections(), server.close()));
  const keys = { endpoint: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, bucket: "pictures", region: "auto", id: "me", secret: "s" };
  return { all, keys, files: bucket(keys, () => now) };
}

describe("storage", () => {
  it("keeps something, and says when there's nothing there", async () => {
    const { files } = await storage();
    await files.put("photos/a.jpg", Buffer.from("one"), "image/jpeg");
    expect(Buffer.from((await files.get("photos/a.jpg"))!).toString()).toBe("one");
    expect(await files.get("photos/b.jpg")).toBeNull();
    await files.remove("photos/a.jpg");
    expect(await files.get("photos/a.jpg")).toBeNull();
  });
  it("sends something big along as it comes, and opens some of it", async () => {
    const { all, files } = await storage();
    await files.big!.put("videos/a.mp4", 10, Readable.from([Buffer.from("01234"), Buffer.from("56789")]), "video/mp4", new PassThrough());
    expect(all.get("videos/a.mp4")!.bytes.toString()).toBe("0123456789");
    const some = (await files.big!.open("videos/a.mp4", "bytes=2-4"))!;
    expect([some.status, some.headers, Buffer.concat(await some.body.toArray()).toString()]).toEqual([206, { "content-length": "3", "content-range": "bytes 2-4/10" }, "234"]);
    expect([await files.big!.has("videos/a.mp4"), await files.big!.has("videos/b.mp4"), await files.big!.open("videos/b.mp4")]).toEqual([true, false, null]);
  });
  it("keeps nothing of what was stopped partway, and says why it was", async () => {
    const { all, files } = await storage();
    const stops = new PassThrough({ transform: (_x, _y, done) => done(new Error("too long")) });
    await expect(files.big!.put("videos/a.mp4", 10, Readable.from([Buffer.from("01234")]), "video/mp4", stops)).rejects.toThrow("too long");
    expect(all.size).toBe(0);
  });
  it("says what the storage said when it's refused", async () => {
    const { keys } = await storage();
    await expect(bucket({ ...keys, id: "nobody" }, () => now).get("photos/a.jpg")).rejects.toThrow("the storage answered 403: AccessDenied");
  });
  it("clears away what nobody has anymore, but nothing from today", async () => {
    const { all, files } = await storage();
    for (const [name, when] of [["a", old], ["b", old], ["c", old], ["d", now], ["e", old]] as const) all.set(`photos/${name}.jpg`, { bytes: Buffer.from(name), at: when });
    await files.sweep(new Set(["photos/b.jpg"]));
    expect([...all.keys()]).toEqual(["photos/b.jpg", "photos/d.jpg"]);
  });
  it("takes over what was kept beside the database before there was any", async () => {
    const dir = mkdtempSync(join(tmpdir(), "files-"));
    close.push(() => rmSync(dir, { recursive: true }));
    const before = diskFiles(dir), { all, files } = await storage(), both = movedOver(dir, files);
    await before.put("photos/a.jpg", Buffer.from("a"), "image/jpeg");
    await before.put("photos/gone.jpg", Buffer.from("x"), "image/jpeg");
    expect(Buffer.from((await both.get("photos/a.jpg"))!).toString()).toBe("a");
    await both.sweep(new Set(["photos/a.jpg"]));
    expect([[...all.keys()], readdirSync(join(dir, "photos"))]).toEqual([["photos/a.jpg"], []]);
    expect(Buffer.from((await both.get("photos/a.jpg"))!).toString()).toBe("a");
    expect(both.big).toBeDefined();
  });
});

it("reads a list a page at a time", () => {
  expect(readList("<R><IsTruncated>false</IsTruncated></R>")).toEqual({ names: [], next: null });
});
