import { describe, expect, it } from "vitest";
import { liveGifs } from "../src/klipy.ts";
import { cleanJpeg } from "../src/photos.ts";

/** The smallest thing that's laid out as a JPEG: 30 by 20, with what a camera would add. */
const seg = (marker: number, body: number[]) => [0xff, marker, 0, body.length + 2, ...body];
const jpeg = Uint8Array.from([0xff, 0xd8, ...seg(0xe0, [1]), ...seg(0xe1, [69, 120, 105, 102]), ...seg(0xc0, [8, 0, 20, 0, 30, 1]), ...seg(0xda, [0]), 1, 2, 0xff, 0xd9]);

describe("photos", () => {
  it("are read for their size, without what the camera wrote", () => {
    const out = cleanJpeg(jpeg)!;
    expect([out.w, out.h]).toEqual([30, 20]);
    expect(Buffer.from(out.bytes).includes("Exif")).toBe(false);
    expect([...out.bytes.slice(-2)]).toEqual([0xff, 0xd9]);
  });
  it("are refused when they aren't JPEGs", () => {
    expect(cleanJpeg(Uint8Array.from([0x89, 0x50, 0x4e, 0x47]))).toBeNull();
    expect(cleanJpeg(jpeg.slice(0, 8))).toBeNull();
  });
});

const format = (url: string) => ({ url, dims: [200, 100] });
const answer = (results: unknown[]) => (async () => new Response(JSON.stringify({ results }))) as typeof fetch;

describe("GIFs", () => {
  it("are only ever from KLIPY's own addresses", async () => {
    const good = { content_description: "popcorn", media_formats: { gif: format("https://static.klipy.com/a.gif"), tinygif: format("https://static.klipy.com/a-s.gif") } };
    const bad = { media_formats: { gif: format("https://example.com/a.gif"), tinygif: format("https://example.com/b.gif") } };
    expect(await liveGifs("k", answer([good, bad])).search("popcorn")).toEqual([{ url: "https://static.klipy.com/a.gif", preview: "https://static.klipy.com/a-s.gif", w: 200, h: 100, title: "popcorn" }]);
  });
  it("say so when they can't be had", async () => {
    await expect(liveGifs("k", (async () => new Response("no", { status: 500 })) as typeof fetch).search("")).rejects.toThrow("Couldn't get GIFs");
  });
});
