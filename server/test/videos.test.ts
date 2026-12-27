import { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { VideoCleaner } from "../src/videos.ts";
import { TAKEN_AT as WHERE, box, ftyp, movie, mvhd, video } from "./madeUp.ts";

/** What comes out the other end, sent `step` bytes at a time. */
async function through(bytes: Buffer, step = bytes.length, size = bytes.length): Promise<Buffer> {
  const pieces = Array.from({ length: Math.ceil(bytes.length / step) }, (_, n) => bytes.subarray(n * step, (n + 1) * step));
  const cleaner = new VideoCleaner(size), from = Readable.from(pieces);
  from.on("error", () => {});
  return Buffer.concat(await from.pipe(cleaner).toArray());
}

describe("a video on its way in", () => {
  it("loses where it was taken, and nothing else, however it's cut up", async () => {
    for (const step of [1, 7, 1000]) {
      const bytes = video(), out = await through(bytes, step);
      expect(out.length).toBe(bytes.length);
      expect(out.includes(WHERE)).toBe(false);
      expect(["pictures and sound", "track", "mvhd"].every((x) => out.includes(x))).toBe(true);
      // Where everything is hasn't moved, so what lists the frames is still right.
      expect(out.indexOf("pictures and sound")).toBe(bytes.indexOf("pictures and sound"));
    }
  });
  it("loses it from outside of the movie too, wherever that is", async () => {
    const out = await through(Buffer.concat([ftyp, box("uuid", WHERE), movie(), box("meta", WHERE), box("mdat", "pictures")]), 5);
    expect(out.includes(WHERE)).toBe(false);
    expect(out.includes("pictures")).toBe(true);
  });
  it("can be 30 seconds long, and a little over", async () => {
    for (const long of [false, true]) {
      await through(Buffer.concat([ftyp, movie(31, long)]));
      await expect(through(Buffer.concat([ftyp, movie(45, long)]))).rejects.toThrow("That video is 45 seconds long. Pick one of up to 30 seconds.");
    }
  });
  it("is refused when it isn't one, or it isn't all there", async () => {
    const whole = video(), wrong = "Couldn't send that video. Try another one.";
    for (const bytes of [Buffer.from("<html>not a video at all</html>"), whole.subarray(0, -5), Buffer.concat([ftyp, box("mdat", "x")]), Buffer.concat([ftyp, box("moov", mvhd(9), box("mvex", "x"))]), Buffer.concat([ftyp, box("moov", box("udta", "x").subarray(0, 8))])])
      await expect(through(bytes, 9)).rejects.toThrow(wrong);
    // It has to be as big as the phone said.
    for (const by of [-1, 1]) await expect(through(whole, 9, whole.length + by)).rejects.toThrow(wrong);
  });
});
